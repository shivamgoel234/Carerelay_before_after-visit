import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const APP_URL = process.env.APP_URL ?? 'http://127.0.0.1:5173';
const BACKEND_ENV = path.join(process.cwd(), 'carerelay-backend', '.env');

type SeedState = {
  enabled: boolean;
  visitId?: string;
  taskIds: string[];
  escalationId?: string;
  marker: string;
};

const seedState: SeedState = {
  enabled: process.env.QA_SEED !== 'false',
  taskIds: [],
  marker: `QA Browser ${Date.now()}`,
};

function readBackendEnv() {
  if (!existsSync(BACKEND_ENV)) return {};
  return Object.fromEntries(
    readFileSync(BACKEND_ENV, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && line.includes('='))
      .map((line) => {
        const index = line.indexOf('=');
        return [line.slice(0, index), line.slice(index + 1)];
      }),
  ) as Record<string, string>;
}

async function supabaseRequest(table: string, init: RequestInit, query = '') {
  const env = readBackendEnv();
  const url = env.SUPABASE_URL;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Missing Supabase service credentials for QA seeding');

  const response = await fetch(`${url}/rest/v1/${table}${query}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });
  if (!response.ok) throw new Error(`${table} ${response.status}: ${await response.text()}`);
  if (response.status === 204) return null;
  return response.json();
}

async function getFirstRow<T>(table: string, query: string): Promise<T> {
  const rows = await supabaseRequest(table, { method: 'GET' }, query) as T[];
  if (!rows.length) throw new Error(`No rows found for ${table}${query}`);
  return rows[0];
}

async function seedQaData() {
  if (!seedState.enabled) return;

  const doctor = await getFirstRow<{ id: string }>('doctors', '?select=id&limit=1');
  const patient = await getFirstRow<{ id: string }>('patients', `?select=id&doctor_id=eq.${doctor.id}&limit=1`);
  const visitId = randomUUID();
  const taskId = randomUUID();
  const escalationId = randomUUID();

  await supabaseRequest('visits', {
    method: 'POST',
    body: JSON.stringify({
      id: visitId,
      patient_id: patient.id,
      doctor_id: doctor.id,
      date: new Date().toISOString(),
      duration_seconds: 540,
      transcript: `${seedState.marker} transcript`,
      summary: 'QA seeded draft for browser review.',
      specialty: 'Internal Medicine',
      status: 'draft',
      diagnoses: [],
      medications_changed: [],
      tests_ordered: [],
    }),
  });

  await supabaseRequest('tasks', {
    method: 'POST',
    body: JSON.stringify({
      id: taskId,
      visit_id: visitId,
      patient_id: patient.id,
      title: `${seedState.marker} review task`,
      description: 'Confirm the browser approval flow works.',
      category: 'education',
      priority: 'P1',
      status: 'pending',
      due_date: 'Today',
      due_window: 'Today',
      why_it_matters: 'This verifies plan review in a real browser.',
      how_to: ['Open the draft', 'Approve the generated task'],
      doctor_note: 'QA seeded task.',
      confidence: 0.94,
      ai_extracted: true,
    }),
  });

  await supabaseRequest('escalations', {
    method: 'POST',
    body: JSON.stringify({
      id: escalationId,
      patient_id: patient.id,
      doctor_id: doctor.id,
      severity: 'high',
      type: 'QA_BROWSER_ESCALATION',
      message: `${seedState.marker} escalation requires acknowledgement`,
      triggered_by: 'safety_tripwire',
      acknowledged: false,
    }),
  });

  seedState.visitId = visitId;
  seedState.taskIds = [taskId];
  seedState.escalationId = escalationId;
}

async function cleanupQaData() {
  if (!seedState.enabled) return;
  if (seedState.escalationId) {
    await supabaseRequest('escalations', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }, `?id=eq.${seedState.escalationId}`).catch(() => null);
  }
  if (seedState.visitId) {
    await supabaseRequest('visits', { method: 'DELETE', headers: { Prefer: 'return=minimal' } }, `?id=eq.${seedState.visitId}`).catch(() => null);
  }
}

async function loginAs(page, role: 'patient' | 'doctor') {
  await page.goto(APP_URL, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2200);
  await page
    .getByRole('button', { name: role === 'doctor' ? /I'm a clinician/i : /I'm a patient/i })
    .click();
  await page.waitForLoadState('networkidle');
}

function doctorNav(page, name: string | RegExp) {
  return page.locator('nav').getByRole('button', { name });
}

test.describe.configure({ mode: 'serial' });
test.beforeAll(seedQaData);
test.afterAll(cleanupQaData);

test.describe('CareRelay browser QA', () => {
  test('patient navigation, vitals containment, task detail, and chat', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await loginAs(page, 'patient');
    await expect(page.getByText(/Today's Tasks/i)).toBeVisible({ timeout: 15000 });

    await page.getByRole('button', { name: /Visit tab/i }).click();
    await expect(page.getByText(/Your Visit/i)).toBeVisible();

    await page.getByRole('button', { name: /Docs tab/i }).click();
    await expect(page.getByRole('heading', { name: 'Documents' })).toBeVisible();

    await page.getByRole('button', { name: /Ask tab/i }).click();
    await expect(page.getByPlaceholder(/Ask anything/i)).toBeVisible();
    await page.getByPlaceholder(/Ask anything/i).fill('Can I take metformin without food?');
    await page.keyboard.press('Enter');
    await expect(page.getByText(/Can I take metformin without food/i).last()).toBeVisible();
    await expect(page.getByText(/Always confirm with Dr/i).last()).toBeVisible({ timeout: 20000 });

    await page.getByRole('button', { name: /Tasks tab/i }).click();
    await expect(page.getByLabel(/Open task:/i).first()).toBeVisible();
    await page.getByLabel(/Open task:/i).first().click();
    await expect(page.getByText(/WHY THIS MATTERS/i)).toBeVisible();
    await page.getByRole('button', { name: /Tasks/i }).click();

    await page.getByRole('button', { name: /Vitals tab/i }).click();
    await expect(page.getByRole('heading', { name: 'Vitals' })).toBeVisible();
    await page.getByRole('button', { name: /Tasks tab/i }).click();
    await expect(page.getByText(/Today's Tasks/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('doctor navigation, seeded plan approval, and escalation acknowledgement', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (error) => errors.push(error.message));

    await loginAs(page, 'doctor');
    await expect(page.getByText(/Good morning|Good afternoon|Good evening/i).first()).toBeVisible({ timeout: 15000 });

    await doctorNav(page, /^Inbox/i).click();
    await expect(page.getByText(/Inbox/i).first()).toBeVisible();

    if (seedState.enabled) {
      await expect(page.getByRole('button', { name: /Quick Review/i }).first()).toBeVisible({ timeout: 15000 });
      await page.getByRole('button', { name: /Quick Review/i }).first().click();
      await expect(page.getByText(new RegExp(`${seedState.marker} review task`))).toBeVisible();
      await page.getByRole('button', { name: /Approve All/i }).click();
      await expect(page.getByText(/Plan approved & sent/i)).toBeVisible({ timeout: 15000 });
    }

    await doctorNav(page, /^Escalations/i).click();
    await expect(page.getByText(/Escalations/i).first()).toBeVisible();

    if (seedState.enabled) {
      await expect(page.getByText(new RegExp(seedState.marker))).toBeVisible({ timeout: 15000 });
      await page.getByRole('button', { name: /^Acknowledge$/i }).first().click();
      await page.getByRole('button', { name: /Confirm Acknowledge/i }).click();
      await expect(page.getByText(new RegExp(seedState.marker))).toBeHidden({ timeout: 15000 });
    }

    await doctorNav(page, /^Templates$/i).click();
    await expect(page.getByText(/Template Library/i)).toBeVisible();

    await doctorNav(page, /^Settings$/i).click();
    await expect(page.getByText(/Settings/i).first()).toBeVisible();

    await doctorNav(page, /^Patients$/i).click();
    await expect(page.getByText(/Patient/i).first()).toBeVisible();
    await page.getByText('Carlos Mendoza').first().click();
    await expect(page.getByText(/Overview|Action Plan/i).first()).toBeVisible({ timeout: 15000 });

    expect(errors).toEqual([]);
  });
});
