-- =============================================================================
-- CareRelay Schema — PART 2: Create all RLS policies
-- Run this SECOND, after Part 1 has succeeded
-- =============================================================================

-- ── Doctors policies ─────────────────────────────────────────────────────────
create policy "doctors_own" on public.doctors
  for all using (auth.uid() = user_id);

create policy "patients_read_doctor" on public.doctors
  for select using (
    exists (
      select 1 from public.patients p
      where p.user_id = auth.uid() and p.doctor_id = id
    )
  );

-- ── Patients policies ─────────────────────────────────────────────────────────
create policy "patient_own" on public.patients
  for all using (auth.uid() = user_id);

create policy "doctor_sees_patients" on public.patients
  for all using (
    exists (
      select 1 from public.doctors d
      where d.user_id = auth.uid() and d.id = doctor_id
    )
  );

-- ── Visits policies ───────────────────────────────────────────────────────────
create policy "patient_own_visits" on public.visits
  for select using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );

create policy "doctor_own_visits" on public.visits
  for all using (
    exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

-- ── Tasks policies ────────────────────────────────────────────────────────────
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

-- ── Escalations policies ──────────────────────────────────────────────────────
create policy "doctor_own_escalations" on public.escalations
  for all using (
    exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

create policy "patient_own_escalations" on public.escalations
  for select using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );

-- ── Chat Messages policies ────────────────────────────────────────────────────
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

-- ── Documents policies ────────────────────────────────────────────────────────
create policy "patient_own_documents" on public.documents
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );
