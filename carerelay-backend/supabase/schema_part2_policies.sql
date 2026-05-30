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

create policy "doctor_patient_documents" on public.documents
  for select using (
    exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );

-- â”€â”€ Template / event policies â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
create policy "doctor_templates" on public.template_packs
  for all using (
    doctor_id is null or exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

create policy "doctor_template_tasks" on public.template_tasks
  for all using (
    exists (
      select 1 from public.template_packs tp
      left join public.doctors d on d.id = tp.doctor_id
      where tp.id = template_pack_id and (tp.doctor_id is null or d.user_id = auth.uid())
    )
  );

create policy "patient_task_events" on public.task_events
  for select using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
  );

create policy "doctor_task_events" on public.task_events
  for all using (
    exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );

create policy "document_events_participants" on public.document_events
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
    or exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

create policy "notification_events_participants" on public.notification_events
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
    or exists (select 1 from public.doctors d where d.user_id = auth.uid() and d.id = doctor_id)
  );

create policy "task_reminders_patient_doctor" on public.task_reminders
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
    or exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );

create policy "vitalscan_links_patient_doctor" on public.patient_vitalscan_links
  for all using (
    exists (select 1 from public.patients p where p.user_id = auth.uid() and p.id = patient_id)
    or exists (
      select 1 from public.doctors d
      join public.patients p on p.doctor_id = d.id
      where d.user_id = auth.uid() and p.id = patient_id
    )
  );
