/**
 * CareRelay API Client
 * All calls to the Express backend go through this file.
 * Automatically attaches Supabase JWT to every request.
 */
import { getAuthToken } from './supabase';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

async function authHeaders(): Promise<HeadersInit> {
  const token = await getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ── Patient APIs ─────────────────────────────────────────────────────────────

export async function getPatientDashboard() {
  const res = await fetch(`${BASE_URL}/api/patient/dashboard`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function completeTask(taskId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/patient/complete-task`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ task_id: taskId, note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function blockTask(taskId: string, reason: string) {
  const res = await fetch(`${BASE_URL}/api/patient/block-task`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ task_id: taskId, reason }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ── Chat APIs ────────────────────────────────────────────────────────────────

export async function sendChatMessage(message: string, visitId: string) {
  const headers = await authHeaders();
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, visit_id: visitId }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ role: string; content: string; isEmergency: boolean }>;
}

export async function getChatHistory(visitId: string) {
  const res = await fetch(`${BASE_URL}/api/chat/history?visit_id=${visitId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ── Doctor APIs ──────────────────────────────────────────────────────────────

export async function getDoctorDashboard() {
  const res = await fetch(`${BASE_URL}/api/doctor/dashboard`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getPendingDrafts() {
  const res = await fetch(`${BASE_URL}/api/pending-drafts`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function approvePlan(
  visitId: string,
  approvedTaskIds: string[],
  rejectedTaskIds: string[],
  edits: Record<string, object>
) {
  const res = await fetch(`${BASE_URL}/api/approve-plan`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      visit_id: visitId,
      approved_task_ids: approvedTaskIds,
      rejected_task_ids: rejectedTaskIds,
      edits,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getPatientDetail(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function generatePreVisitSummary(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/pre-visit-summary`, {
    method: 'POST',
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getPatientChatHistory(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/chat`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getPatientDocuments(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/documents`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function acknowledgeEscalation(escalationId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/acknowledge-escalation`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ escalation_id: escalationId, note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function uploadRecording(audioFile: File, patientId: string) {
  const token = await getAuthToken();
  const formData = new FormData();
  formData.append('audio', audioFile);
  formData.append('patient_id', patientId);

  const res = await fetch(`${BASE_URL}/api/transcribe`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: formData,
    // Note: Do NOT set Content-Type here — browser sets it with boundary for multipart
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ── Document APIs ─────────────────────────────────────────────────────────────

export interface DocumentRecord {
  id: string;
  patient_id: string;
  name: string;
  type: string;
  storage_path?: string;
  ai_summary?: string;
  linked_task_id?: string;
  status: 'processing' | 'complete' | 'linked';
  uploaded_at: string;
}

export async function getDocuments() {
  const res = await fetch(`${BASE_URL}/api/patient/documents`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ documents: DocumentRecord[] }>;
}

export async function uploadDocument(file: File, type: string) {
  const token = await getAuthToken();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', type);

  const res = await fetch(`${BASE_URL}/api/patient/upload-document`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: formData,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ document: DocumentRecord }>;
}
