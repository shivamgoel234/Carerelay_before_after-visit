/**
 * CareRelay One-Command Setup Script
 * Run: node setup.mjs
 * 
 * This script:
 *  1. Creates doctor@carerelay.com and patient@carerelay.com in Supabase Auth
 *  2. Sets their role metadata
 *  3. Creates their doctor/patient rows in the database
 *  4. Creates a sample visit + tasks so the dashboards are not empty
 */

import { createClient } from '@supabase/supabase-js';
import ws from 'ws';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// ── Load .env manually (no dotenv needed) ────────────────────────────────────
const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, '.env');
let SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY;

try {
  const envContent = readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const [key, ...rest] = line.split('=');
    const value = rest.join('=').trim();
    if (key?.trim() === 'SUPABASE_URL') SUPABASE_URL = value;
    if (key?.trim() === 'SUPABASE_SERVICE_ROLE_KEY') SUPABASE_SERVICE_ROLE_KEY = value;
  }
} catch {
  console.error('❌ Could not read .env file. Make sure it exists in carerelay-backend/');
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}

// ── Init Supabase with service role (admin access) ───────────────────────────
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: ws },
});

const log = (emoji, msg) => console.log(`${emoji}  ${msg}`);
const ok  = (msg) => console.log(`  ✅ ${msg}`);
const err = (msg) => console.log(`  ❌ ${msg}`);

// ── Helper: create or get auth user ──────────────────────────────────────────
async function upsertUser(email, password, role) {
  // Check if user already exists
  const { data: existing } = await supabase.auth.admin.listUsers();
  const found = existing?.users?.find(u => u.email === email);

  if (found) {
    ok(`User already exists: ${email} (${found.id})`);
    // Ensure metadata is correct
    await supabase.auth.admin.updateUserById(found.id, {
      user_metadata: { role },
    });
    return found.id;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { role },
  });

  if (error) {
    err(`Failed to create ${email}: ${error.message}`);
    process.exit(1);
  }

  ok(`Created auth user: ${email} (${data.user.id})`);
  return data.user.id;
}

// ── Main setup ────────────────────────────────────────────────────────────────
async function main() {
  console.log('\n🚀  CareRelay Setup Script Starting...\n');
  console.log(`   URL: ${SUPABASE_URL}\n`);

  // ── Step 1: Create Auth Users ─────────────────────────────────────────────
  log('👤', 'Creating auth users...');
  const doctorUserId  = await upsertUser('doctor@carerelay.com',  'password123', 'doctor');
  const patientUserId = await upsertUser('patient@carerelay.com', 'password123', 'patient');

  // ── Step 2: Create Doctor Profile ─────────────────────────────────────────
  log('🩺', 'Setting up doctor profile...');
  const { data: existingDoctor } = await supabase
    .from('doctors')
    .select('id')
    .eq('user_id', doctorUserId)
    .single();

  let doctorId;
  if (existingDoctor) {
    doctorId = existingDoctor.id;
    ok(`Doctor profile already exists (${doctorId})`);
  } else {
    const { data: newDoctor, error: docErr } = await supabase
      .from('doctors')
      .insert({ user_id: doctorUserId, name: 'Dr. Priya Sharma', specialty: 'Internal Medicine' })
      .select('id')
      .single();

    if (docErr) { err(`Failed to create doctor: ${docErr.message}`); process.exit(1); }
    doctorId = newDoctor.id;
    ok(`Doctor profile created (${doctorId})`);
  }

  // ── Step 3: Create Patient Profile ────────────────────────────────────────
  log('🏥', 'Setting up patient profile...');
  const { data: existingPatient } = await supabase
    .from('patients')
    .select('id')
    .eq('user_id', patientUserId)
    .single();

  let patientId;
  if (existingPatient) {
    patientId = existingPatient.id;
    ok(`Patient profile already exists (${patientId})`);
  } else {
    const { data: newPatient, error: patErr } = await supabase
      .from('patients')
      .insert({
        user_id:    patientUserId,
        doctor_id:  doctorId,
        name:       'Carlos Mendoza',
        age:        54,
        dob:        '12 March 1972',
        conditions: ['Type 2 Diabetes', 'Hypertension'],
        medications: ['Metformin 500mg', 'Lisinopril 10mg'],
        risk_level: 'high',
        avatar:     'CM',
      })
      .select('id')
      .single();

    if (patErr) { err(`Failed to create patient: ${patErr.message}`); process.exit(1); }
    patientId = newPatient.id;
    ok(`Patient profile created (${patientId})`);
  }

  // ── Step 4: Create a sample approved visit ────────────────────────────────
  log('📋', 'Creating sample visit + tasks...');

  const { data: existingVisit } = await supabase
    .from('visits')
    .select('id')
    .eq('patient_id', patientId)
    .eq('status', 'approved')
    .single();

  let visitId;
  if (existingVisit) {
    visitId = existingVisit.id;
    ok(`Sample visit already exists (${visitId})`);
  } else {
    const { data: newVisit, error: visitErr } = await supabase
      .from('visits')
      .insert({
        patient_id:      patientId,
        doctor_id:       doctorId,
        date:            new Date().toISOString(),
        duration_seconds: 840,
        status:          'approved',
        specialty:       'Internal Medicine',
        summary:         'Follow-up for Type 2 Diabetes and Hypertension. Patient reports fatigue. HbA1c at 8.2%. Blood pressure elevated at 148/92. Medication compliance is inconsistent. Lifestyle modifications discussed.',
        diagnoses:       [{ code: 'E11', name: 'Type 2 Diabetes Mellitus' }, { code: 'I10', name: 'Essential Hypertension' }],
        medications_changed: [{ name: 'Metformin', change: 'Increased to 1000mg twice daily' }],
        tests_ordered:   [{ name: 'HbA1c', due: 'In 3 months' }, { name: 'Lipid Panel', due: 'In 3 months' }],
      })
      .select('id')
      .single();

    if (visitErr) { err(`Failed to create visit: ${visitErr.message}`); process.exit(1); }
    visitId = newVisit.id;
    ok(`Sample visit created (${visitId})`);
  }

  // ── Step 5: Create sample tasks ───────────────────────────────────────────
  const { data: existingTasks } = await supabase
    .from('tasks')
    .select('id')
    .eq('patient_id', patientId);

  if (existingTasks && existingTasks.length > 0) {
    ok(`Tasks already exist (${existingTasks.length} tasks)`);
  } else {
    const sampleTasks = [
      {
        visit_id:      visitId,
        patient_id:    patientId,
        title:         'Take Metformin 1000mg after breakfast',
        description:   'Take your new increased dose of Metformin every morning after eating to help manage blood sugar levels.',
        category:      'medication',
        priority:      'P0',
        status:        'pending',
        due_date:      'Daily',
        due_window:    'Every morning',
        recurring:     true,
        recurring_frequency: 'daily',
        why_it_matters: 'Metformin is your primary medication for controlling blood sugar. Missing doses allows glucose levels to rise, which can damage your kidneys and eyes over time.',
        how_to:        ['Take 1000mg tablet with your first bite of breakfast', 'Do not take on an empty stomach — this causes nausea', 'Store at room temperature away from sunlight'],
        doctor_note:   'Dr. Sharma has doubled your dose due to your HbA1c of 8.2%. This is essential.',
        confidence:    0.97,
        ai_extracted:  true,
      },
      {
        visit_id:      visitId,
        patient_id:    patientId,
        title:         'Check blood pressure every morning',
        description:   'Measure and record your blood pressure each morning before eating or taking medications.',
        category:      'monitoring',
        priority:      'P1',
        status:        'pending',
        due_date:      'Daily',
        due_window:    'Before breakfast',
        recurring:     true,
        recurring_frequency: 'daily',
        why_it_matters: 'Your blood pressure was 148/92 — significantly above the safe range of 120/80. Daily monitoring helps detect dangerous spikes before they cause a stroke or heart attack.',
        how_to:        ['Sit quietly for 5 minutes before measuring', 'Place cuff on bare upper arm, at heart level', 'Take 2 readings, 1 minute apart, and record both', 'Share your readings log at your next appointment'],
        confidence:    0.95,
        ai_extracted:  true,
      },
      {
        visit_id:      visitId,
        patient_id:    patientId,
        title:         'Walk 30 minutes — moderate pace',
        description:   'Go for a brisk 30-minute walk daily. Can be split into two 15-minute sessions.',
        category:      'lifestyle_exercise',
        priority:      'P1',
        status:        'pending',
        due_date:      'Daily',
        due_window:    'Any time of day',
        recurring:     true,
        recurring_frequency: 'daily',
        why_it_matters: 'Physical activity directly improves insulin sensitivity and lowers blood pressure. Just 30 minutes daily can reduce your HbA1c by up to 0.7%.',
        how_to:        ['Wear comfortable, supportive shoes', 'Bring water — stay hydrated', 'A "moderate pace" means you can talk but not sing', 'Use a park, treadmill, or indoor mall — wherever comfortable'],
        confidence:    0.93,
        ai_extracted:  true,
      },
      {
        visit_id:      visitId,
        patient_id:    patientId,
        title:         'Reduce salt intake — no added salt at table',
        description:   'Avoid adding salt to your food and reduce processed / packaged foods which are high in sodium.',
        category:      'lifestyle_diet',
        priority:      'P2',
        status:        'pending',
        due_date:      'Daily',
        due_window:    'All meals',
        recurring:     true,
        recurring_frequency: 'daily',
        why_it_matters: 'Excess sodium directly causes water retention and raises blood pressure. Reducing salt can lower your systolic pressure by 5-6 mmHg.',
        how_to:        ['Remove the salt shaker from your dining table', 'Read nutrition labels — avoid items with more than 600mg sodium per serving', 'Use lemon juice, cumin, or coriander for flavour instead', 'Avoid pickles, papads, and packaged chips'],
        confidence:    0.91,
        ai_extracted:  true,
      },
      {
        visit_id:      visitId,
        patient_id:    patientId,
        title:         'Book HbA1c blood test — 3 months',
        description:   'Schedule your next HbA1c and Lipid Panel blood test at a pathology lab.',
        category:      'lab_test',
        priority:      'P2',
        status:        'pending',
        due_date:      'Within 3 months',
        due_window:    'Book within 2 weeks',
        recurring:     false,
        why_it_matters: 'The HbA1c test tells us if the new Metformin dose is working. Without this data, Dr. Sharma cannot adjust your treatment plan effectively.',
        how_to:        ['Call your nearest pathology lab to book', 'This test requires fasting (no food for 8 hours before)', 'Bring your prescription and insurance card', 'Bring the results to your next appointment'],
        confidence:    0.96,
        ai_extracted:  true,
      },
    ];

    const { error: tasksErr } = await supabase.from('tasks').insert(sampleTasks);
    if (tasksErr) {
      err(`Failed to create tasks: ${tasksErr.message}`);
    } else {
      ok(`Created ${sampleTasks.length} sample tasks for Carlos`);
    }
  }

  // ── Step 6: Update patient's last_visit_id ────────────────────────────────
  await supabase.from('patients').update({ last_visit_id: visitId }).eq('id', patientId);
  ok('Linked visit to patient profile');

  // ── Done! ─────────────────────────────────────────────────────────────────
  console.log('\n' + '═'.repeat(55));
  console.log('  🎉  CareRelay Setup Complete!');
  console.log('═'.repeat(55));
  console.log('\n  Demo Credentials:');
  console.log('  ┌─────────────────────────────────────────────┐');
  console.log('  │  👨‍⚕️  Doctor   doctor@carerelay.com          │');
  console.log('  │  🧑‍⚕️  Patient  patient@carerelay.com         │');
  console.log('  │  🔑  Password  password123                  │');
  console.log('  └─────────────────────────────────────────────┘');
  console.log('\n  Now start the app:');
  console.log('  1. npm run dev   (in carerelay-backend)');
  console.log('  2. npm run dev   (in carerelay-app)');
  console.log('  3. Open http://localhost:5173\n');
}

main().catch((e) => {
  console.error('\n❌ Setup failed:', e.message);
  process.exit(1);
});
