-- =============================================================================
-- CareRelay Schema — PART 1: Create all tables first
-- Run this FIRST in Supabase SQL Editor
-- =============================================================================

create extension if not exists "uuid-ossp";

-- ── Doctors ──────────────────────────────────────────────────────────────────
create table if not exists public.doctors (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid references auth.users(id) on delete cascade unique,
  name            text not null,
  specialty       text not null default 'General Medicine',
  avatar_url      text,
  created_at      timestamptz default now()
);
alter table public.doctors enable row level security;

-- ── Patients ─────────────────────────────────────────────────────────────────
create table if not exists public.patients (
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
  phone           text,
  created_at      timestamptz default now()
);
alter table public.patients enable row level security;

-- ── Visits ───────────────────────────────────────────────────────────────────
create table if not exists public.visits (
  id                   uuid primary key default gen_random_uuid(),
  patient_id           uuid references public.patients(id) on delete cascade,
  doctor_id            uuid references public.doctors(id),
  date                 timestamptz not null,
  duration_seconds     int,
  audio_url            text,
  transcript           text,
  summary              text,
  specialty            text default 'Internal Medicine',
  status               text default 'processing'
                       check (status in ('processing', 'draft', 'approved', 'sent')),
  diagnoses            jsonb default '[]',
  medications_changed  jsonb default '[]',
  tests_ordered        jsonb default '[]',
  created_at           timestamptz default now()
);
alter table public.visits enable row level security;

-- ── Tasks ────────────────────────────────────────────────────────────────────
create table if not exists public.tasks (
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

-- ── Escalations ──────────────────────────────────────────────────────────────
create table if not exists public.escalations (
  id               uuid primary key default gen_random_uuid(),
  patient_id       uuid references public.patients(id) on delete cascade,
  doctor_id        uuid references public.doctors(id),
  severity         text check (severity in ('critical', 'high', 'medium', 'low')),
  type             text,
  message          text,
  triggered_by     text check (triggered_by in ('chat', 'task_overdue', 'safety_tripwire', 'abnormal_vital', 'document_shared')),
  chat_message_id  uuid,
  status           text default 'open' check (status in ('open', 'acknowledged', 'resolved', 'dismissed')),
  acknowledged     boolean default false,
  acknowledged_by  uuid,
  acknowledged_at  timestamptz,
  resolved_at      timestamptz,
  resolved_by      uuid references public.doctors(id),
  resolution_note  text,
  note             text,
  created_at       timestamptz default now()
);
alter table public.escalations enable row level security;

-- ── Chat Messages ─────────────────────────────────────────────────────────────
create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid references public.patients(id) on delete cascade,
  visit_id    uuid references public.visits(id),
  role        text check (role in ('user', 'assistant', 'emergency')),
  content     text,
  created_at  timestamptz default now()
);
alter table public.chat_messages enable row level security;

-- ── Documents ────────────────────────────────────────────────────────────────
create table if not exists public.documents (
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

-- â”€â”€ Templates â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
create table if not exists public.template_packs (
  id          uuid primary key default gen_random_uuid(),
  doctor_id   uuid references public.doctors(id),
  name        text not null,
  specialty   text not null default 'General Medicine',
  description text,
  is_custom   boolean default false,
  created_at  timestamptz default now()
);
alter table public.template_packs enable row level security;

create table if not exists public.template_tasks (
  id                uuid primary key default gen_random_uuid(),
  template_pack_id  uuid references public.template_packs(id) on delete cascade,
  title             text not null,
  description       text,
  category          text not null,
  priority          text not null check (priority in ('P0', 'P1', 'P2', 'P3')),
  due_window        text,
  sort_order        int default 0,
  created_at        timestamptz default now()
);
alter table public.template_tasks enable row level security;

-- â”€â”€ Events / Notifications â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
create table if not exists public.task_events (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid references public.tasks(id) on delete cascade,
  patient_id  uuid references public.patients(id) on delete cascade,
  event_type  text not null,
  actor_type  text not null,
  note        text,
  created_at  timestamptz default now()
);
alter table public.task_events enable row level security;

create table if not exists public.document_events (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid references public.documents(id) on delete cascade,
  patient_id   uuid references public.patients(id) on delete cascade,
  doctor_id    uuid references public.doctors(id),
  event_type   text not null,
  note         text,
  created_at   timestamptz default now()
);
alter table public.document_events enable row level security;

create table if not exists public.notification_events (
  id          uuid primary key default gen_random_uuid(),
  patient_id  uuid references public.patients(id) on delete cascade,
  doctor_id   uuid references public.doctors(id),
  type        text not null,
  title       text not null,
  body        text,
  read_at     timestamptz,
  created_at  timestamptz default now()
);
alter table public.notification_events enable row level security;

create table if not exists public.task_reminders (
  id              uuid primary key default gen_random_uuid(),
  task_id          uuid references public.tasks(id) on delete cascade,
  patient_id       uuid references public.patients(id) on delete cascade,
  reminder_at      timestamptz,
  status           text default 'scheduled' check (status in ('scheduled', 'sent', 'cancelled')),
  created_at       timestamptz default now()
);
alter table public.task_reminders enable row level security;

create table if not exists public.patient_vitalscan_links (
  id                 uuid primary key default gen_random_uuid(),
  patient_id          uuid references public.patients(id) on delete cascade unique,
  vitalscan_user_id    text not null,
  linked_at           timestamptz default now()
);
alter table public.patient_vitalscan_links enable row level security;

-- ── Realtime ─────────────────────────────────────────────────────────────────
alter publication supabase_realtime add table public.escalations;
alter publication supabase_realtime add table public.tasks;
