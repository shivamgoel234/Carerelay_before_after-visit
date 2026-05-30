-- =============================================================================
-- CareRelay — Supabase Database Schema
-- Run this in: Supabase Dashboard → SQL Editor → New query → Run
-- =============================================================================

-- ── Extensions ──────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ── Doctors ─────────────────────────────────────────────────────────────────
create table public.doctors (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete cascade unique,
  name            text not null,
  specialty       text not null default 'General Medicine',
  avatar_url      text,
  created_at      timestamptz default now()
);
alter table public.doctors enable row level security;
create policy "doctors_own" on public.doctors
  for all using (auth.uid() = user_id);
-- Allow patients to read their doctor's name
create policy "patients_read_doctor" on public.doctors
  for select using (
    exists (
      select 1 from public.patients p
      where p.user_id = auth.uid() and p.doctor_id = id
    )
  );

-- ── Patients ────────────────────────────────────────────────────────────────
create table public.patients (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete cascade unique,
  doctor_id       uuid references public.doctors(id),
  name            text not null,
  age             int,
  dob             text,
  conditions      text[] default '{}',
  medications     text[] default '{}',
  risk_level      text default 'low' check (risk_level in ('low', 'medium', 'high')),
  last_visit_id   uuid,
  avatar          text default 'PT',
  created_at      timestamptz default now()
);
alter table public.patients enable row level security;
-- Patient sees only themselves
create policy "patient_own" on public.patients
  for all using (auth.uid() = user_id);
-- Doctor sees all their patients
create policy "doctor_sees_patients" on public.patients
  for all using (
    exists (
      select 1 from public.doctors d
      where d.user_id = auth.uid() and d.id = doctor_id
    )
  );

-- ── Visits ──────────────────────────────────────────────────────────────────
create table public.visits (
  id                  uuid primary key default gen_random_uuid(),
  patient_id          uuid references public.patients(id) on delete cascade,
  doctor_id           uuid references public.doctors(id),
  date                timestamptz not null,
  duration_seconds    int,
  audio_url           text,
  transcript          text,
  summary             text,
  specialty           text default 'Internal Medicine',
  status              text default 'processing'
                      check (status in ('processing', 'draft', 'approved', 'sent')),
  diagnoses           jsonb default '[]',
  medications_changed jsonb default '[]',
  tests_ordered       jsonb default '[]',
  created_at          timestamptz default now()
);
alter table public.visits enable row level security;
create policy "patient_own_visits" on public.visits
  for select using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );
create policy "doctor_own_visits" on public.visits
  for all using (
    exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

-- ── Tasks ───────────────────────────────────────────────────────────────────
create table public.tasks (
  id                   uuid primary key default gen_random_uuid(),
  visit_id             uuid references public.visits(id) on delete cascade,
  patient_id           uuid references public.patients(id) on delete cascade,
  title                text not null,
  description          text,
  category             text not null,
  priority             text not null check (priority in ('P0', 'P1', 'P2', 'P3')),
  status               text default 'pending'
                       check (status in ('pending', 'completed', 'overdue', 'blocked', 'rejected')),
  due_date             text,
  due_window           text,
  recurring            boolean default false,
  recurring_frequency  text,
  why_it_matters       text,
  how_to               text[] default '{}',
  doctor_note          text,
  source_quote         text,
  source_timestamp     text,
  confidence           float,
  ai_extracted         boolean default true,
  completed_at         timestamptz,
  blocked_reason       text,
  created_at           timestamptz default now()
);
alter table public.tasks enable row level security;
create policy "patient_own_tasks" on public.tasks
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );
create policy "doctor_patient_tasks" on public.tasks
  for all using (
    exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );

-- ── Escalations ─────────────────────────────────────────────────────────────
create table public.escalations (
  id                uuid primary key default gen_random_uuid(),
  patient_id        uuid references public.patients(id) on delete cascade,
  doctor_id         uuid references public.doctors(id),
  severity          text check (severity in ('critical', 'high', 'medium', 'low')),
  type              text,
  message           text,
  triggered_by      text check (triggered_by in ('chat', 'task_overdue', 'safety_tripwire', 'abnormal_vital', 'document_shared')),
  chat_message_id   uuid,
  status            text default 'open' check (status in ('open', 'acknowledged', 'resolved', 'dismissed')),
  acknowledged      boolean default false,
  acknowledged_by   uuid,
  acknowledged_at   timestamptz,
  resolved_at       timestamptz,
  resolved_by       uuid references public.doctors(id),
  resolution_note   text,
  note              text,  -- Doctor's acknowledgment note (was missing from original schema)
  created_at        timestamptz default now()
);
alter table public.escalations enable row level security;
create policy "doctor_own_escalations" on public.escalations
  for all using (
    exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );
create policy "patient_own_escalations" on public.escalations
  for select using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );

-- ── Chat Messages ────────────────────────────────────────────────────────────
create table public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid references public.patients(id) on delete cascade,
  visit_id    uuid references public.visits(id),
  role        text check (role in ('user', 'assistant', 'emergency')),
  content     text,
  created_at  timestamptz default now()
);
alter table public.chat_messages enable row level security;
create policy "patient_own_messages" on public.chat_messages
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );
create policy "doctor_patient_messages" on public.chat_messages
  for select using (
    exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );

-- ── Documents ────────────────────────────────────────────────────────────────
create table public.documents (
  id              uuid primary key default gen_random_uuid(),
  patient_id      uuid references public.patients(id) on delete cascade,
  name            text not null,
  type            text,
  storage_path    text,
  ai_summary      text,
  linked_task_id  uuid references public.tasks(id),
  status          text default 'processing' check (status in ('processing', 'complete', 'linked')),
  shared_at       timestamptz,
  review_status   text default 'private' check (review_status in ('private', 'shared', 'reviewed')),
  reviewed_by     uuid references public.doctors(id),
  review_note     text,
  uploaded_at     timestamptz default now()
);
alter table public.documents enable row level security;
create policy "patient_own_documents" on public.documents
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );

-- ── Enable Realtime on escalations and tasks ─────────────────────────────────
-- This lets doctors get live badge updates when escalations are created
alter publication supabase_realtime add table public.escalations;
alter publication supabase_realtime add table public.tasks;

-- ── Storage Buckets ──────────────────────────────────────────────────────────
-- Run in Supabase Dashboard → Storage → Create buckets:
-- 1. Name: "carerelay-audio"     — Private, for consultation recordings
-- 2. Name: "carerelay-documents" — Private, for patient-uploaded documents
-- 
-- Or via SQL (requires pg_storage extension):
-- insert into storage.buckets (id, name, public) values ('carerelay-audio', 'carerelay-audio', false);
-- insert into storage.buckets (id, name, public) values ('carerelay-documents', 'carerelay-documents', false);
--
-- Storage RLS (run after creating buckets):
-- create policy "doctor_audio_upload" on storage.objects for insert
--   with check (bucket_id = 'carerelay-audio' and auth.role() = 'authenticated');
-- create policy "patient_doc_upload" on storage.objects for insert
--   with check (bucket_id = 'carerelay-documents' and auth.role() = 'authenticated');

-- =============================================================================
-- MIGRATION: If escalations table already exists, add the note column:
-- alter table public.escalations add column if not exists note text;
-- =============================================================================

-- =============================================================================
-- DEMO SEED DATA — Insert after running schema above
-- Replace UUIDs with real Supabase Auth user IDs after creating accounts
-- =============================================================================

-- After creating accounts in Supabase Auth dashboard, run:
-- INSERT INTO public.doctors (user_id, name, specialty) VALUES ('<DOCTOR_USER_ID>', 'Dr. Priya Sharma', 'Internal Medicine');
-- INSERT INTO public.patients (user_id, doctor_id, name, age, dob, conditions, medications, avatar)
--   VALUES ('<PATIENT_USER_ID>', '<DOCTOR_ID>', 'Carlos Mendoza', 54, '12 March 1972',
--           ARRAY['Type 2 Diabetes', 'Hypertension'], ARRAY['Metformin 500mg', 'Lisinopril 10mg'], 'CM');

-- =============================================================================
-- MIGRATION: Add phone number to patients table
-- alter table public.patients add column if not exists phone text;
-- =============================================================================
