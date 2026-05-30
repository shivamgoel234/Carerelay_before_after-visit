import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, getDoctorId, requireDoctor, requirePatient } from '../middleware/auth';
import { supabase } from '../lib/supabase';
import { latestReadings } from '../vitalscan/services/vitals.service.js';
import { memory as vitalScanMemory } from '../vitalscan/services/store.js';

const router = Router();

type Priority = 'P0' | 'P1' | 'P2' | 'P3';
type Category =
  | 'medication'
  | 'lab_test'
  | 'appointment'
  | 'monitoring'
  | 'lifestyle_diet'
  | 'lifestyle_exercise'
  | 'warning_sign'
  | 'referral'
  | 'documentation'
  | 'education';

type TemplateTaskSeed = {
  title: string;
  category: Category;
  priority: Priority;
  dueWindow: string;
  description?: string;
};

const fallbackTemplatePacks = [
  {
    id: 'tp1',
    name: 'Type 2 Diabetes - Initial Diagnosis',
    specialty: 'Endocrinology',
    description: 'Initial diabetes follow-up tasks covering medication, labs, screening, and lifestyle.',
    tasks: [
      { title: 'Take Metformin as prescribed', category: 'medication', priority: 'P0', dueWindow: 'Daily' },
      { title: 'HbA1c Blood Test', category: 'lab_test', priority: 'P1', dueWindow: '3 months' },
      { title: 'Fasting Blood Glucose Test', category: 'lab_test', priority: 'P1', dueWindow: '1 month' },
      { title: 'Ophthalmology Referral', category: 'referral', priority: 'P1', dueWindow: '6 weeks' },
      { title: 'Podiatry / Foot Examination', category: 'appointment', priority: 'P2', dueWindow: '3 months' },
      { title: 'Daily blood glucose monitoring', category: 'monitoring', priority: 'P2', dueWindow: 'Daily' },
      { title: 'Reduce refined carbohydrate intake', category: 'lifestyle_diet', priority: 'P2', dueWindow: 'Ongoing' },
      { title: 'Walk 30 minutes daily', category: 'lifestyle_exercise', priority: 'P2', dueWindow: 'Daily' },
      { title: 'Diabetic education programme', category: 'education', priority: 'P3', dueWindow: '2 months' },
      { title: 'Warning: Hypoglycaemia signs', category: 'warning_sign', priority: 'P0', dueWindow: 'Ongoing' },
    ] satisfies TemplateTaskSeed[],
  },
  {
    id: 'tp2',
    name: 'Hypertension - Initial Diagnosis',
    specialty: 'Cardiology',
    description: 'Blood pressure medication, home monitoring, safety warnings, and baseline testing.',
    tasks: [
      { title: 'Take Lisinopril as prescribed', category: 'medication', priority: 'P0', dueWindow: 'Daily' },
      { title: 'Daily blood pressure monitoring', category: 'monitoring', priority: 'P1', dueWindow: 'Daily' },
      { title: 'Renal Function Tests', category: 'lab_test', priority: 'P1', dueWindow: '6 weeks' },
      { title: 'ECG Recording', category: 'lab_test', priority: 'P2', dueWindow: '1 month' },
      { title: 'Reduce sodium intake', category: 'lifestyle_diet', priority: 'P2', dueWindow: 'Ongoing' },
      { title: 'Warning: BP > 180/120', category: 'warning_sign', priority: 'P0', dueWindow: 'Ongoing' },
    ] satisfies TemplateTaskSeed[],
  },
  {
    id: 'tp3',
    name: 'Post-Stent / CAD',
    specialty: 'Cardiology',
    description: 'Cardiac medication adherence, rehab, symptom warnings, and follow-up labs.',
    tasks: [
      { title: 'Take antiplatelet medication exactly as prescribed', category: 'medication', priority: 'P0', dueWindow: 'Daily' },
      { title: 'Cardiology follow-up appointment', category: 'appointment', priority: 'P1', dueWindow: '2 weeks' },
      { title: 'Cardiac rehabilitation enrolment', category: 'referral', priority: 'P1', dueWindow: '1 month' },
      { title: 'Lipid panel blood test', category: 'lab_test', priority: 'P2', dueWindow: '6 weeks' },
      { title: 'Warning: chest pain or shortness of breath', category: 'warning_sign', priority: 'P0', dueWindow: 'Ongoing' },
    ] satisfies TemplateTaskSeed[],
  },
  {
    id: 'tp4',
    name: 'Asthma - Acute Episode',
    specialty: 'Respiratory',
    description: 'Inhaler use, symptom monitoring, triggers, and urgent warning signs.',
    tasks: [
      { title: 'Use reliever inhaler as directed', category: 'medication', priority: 'P0', dueWindow: 'As needed' },
      { title: 'Record peak flow readings', category: 'monitoring', priority: 'P1', dueWindow: 'Daily' },
      { title: 'Avoid known asthma triggers', category: 'education', priority: 'P2', dueWindow: 'Ongoing' },
      { title: 'Warning: worsening breathlessness', category: 'warning_sign', priority: 'P0', dueWindow: 'Ongoing' },
    ] satisfies TemplateTaskSeed[],
  },
  {
    id: 'tp5',
    name: 'Depression/Anxiety',
    specialty: 'Mental Health',
    description: 'Medication adherence, therapy follow-up, mood tracking, and crisis warning signs.',
    tasks: [
      { title: 'Take mental health medication as prescribed', category: 'medication', priority: 'P1', dueWindow: 'Daily' },
      { title: 'Schedule therapy follow-up', category: 'appointment', priority: 'P1', dueWindow: '2 weeks' },
      { title: 'Track mood and sleep daily', category: 'monitoring', priority: 'P2', dueWindow: 'Daily' },
      { title: 'Warning: thoughts of self-harm', category: 'warning_sign', priority: 'P0', dueWindow: 'Ongoing' },
    ] satisfies TemplateTaskSeed[],
  },
];

router.get('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.userRole === 'doctor') {
      const { data } = await supabase
        .from('doctors')
        .select('id, name, specialty, avatar_url, created_at')
        .eq('user_id', req.userId)
        .single();
      res.json({ role: 'doctor', profile: data ?? null });
      return;
    }

    if (req.userRole === 'patient') {
      const { data } = await supabase
        .from('patients')
        .select('id, name, age, dob, conditions, medications, risk_level, avatar, phone, created_at')
        .eq('user_id', req.userId)
        .single();
      res.json({ role: 'patient', profile: data ?? null });
      return;
    }

    res.json({ role: req.userRole ?? null, profile: null });
  } catch (err) {
    console.error('[GET /me] Error:', err);
    res.status(500).json({ error: 'Internal server error', code: 'ME_LOAD_FAILED' });
  }
});

router.patch('/me', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.userRole === 'doctor') {
      const allowed = pick(req.body, ['name', 'specialty', 'avatar_url']);
      const { data, error } = await supabase
        .from('doctors')
        .update(allowed)
        .eq('user_id', req.userId)
        .select('id, name, specialty, avatar_url, created_at')
        .single();
      if (error) throw error;
      res.json({ profile: data });
      return;
    }

    if (req.userRole === 'patient') {
      const allowed = pick(req.body, ['name', 'phone', 'avatar']);
      const { data, error } = await supabase
        .from('patients')
        .update(allowed)
        .eq('user_id', req.userId)
        .select('id, name, age, dob, conditions, medications, risk_level, avatar, phone, created_at')
        .single();
      if (error) throw error;
      res.json({ profile: data });
      return;
    }

    res.status(400).json({ error: 'Unknown role', code: 'UNKNOWN_ROLE' });
  } catch (err) {
    console.error('[PATCH /me] Error:', err);
    res.status(500).json({ error: 'Could not save profile', code: 'ME_SAVE_FAILED' });
  }
});

router.get('/doctor/templates', authenticate, requireDoctor, async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data, error } = await supabase
      .from('template_packs')
      .select('id, name, specialty, description, template_tasks (id, title, category, priority, due_window, description)')
      .order('name');

    if (!error && data?.length) {
      res.json({
        templates: data.map((pack: any) => ({
          id: pack.id,
          name: pack.name,
          specialty: pack.specialty,
          description: pack.description,
          taskCount: pack.template_tasks?.length ?? 0,
          tasks: (pack.template_tasks ?? []).map((task: any) => ({
            id: task.id,
            title: task.title,
            category: task.category,
            priority: task.priority,
            dueWindow: task.due_window,
            description: task.description,
          })),
        })),
        source: 'database',
      });
      return;
    }

    res.json({ templates: normalizeFallbackTemplates(), source: 'fallback' });
  } catch (err) {
    console.error('[GET /doctor/templates] Error:', err);
    res.json({ templates: normalizeFallbackTemplates(), source: 'fallback' });
  }
});

router.post('/doctor/templates', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const id = uuidv4();
    const { name, specialty = 'General Medicine', description = '', tasks = [] } = req.body;
    if (!name) {
      res.status(400).json({ error: 'Template name is required', code: 'TEMPLATE_NAME_REQUIRED' });
      return;
    }

    const { error } = await supabase.from('template_packs').insert({
      id,
      doctor_id: doctorId,
      name,
      specialty,
      description,
      is_custom: true,
      created_at: new Date().toISOString(),
    });

    if (error) throw error;

    if (Array.isArray(tasks) && tasks.length) {
      await supabase.from('template_tasks').insert(tasks.map((task: any, index: number) => ({
        id: uuidv4(),
        template_pack_id: id,
        title: task.title,
        description: task.description ?? '',
        category: task.category ?? 'education',
        priority: task.priority ?? 'P2',
        due_window: task.dueWindow ?? task.due_window ?? 'TBD',
        sort_order: index,
      })));
    }

    res.json({ template: { id, name, specialty, description, tasks } });
  } catch (err) {
    console.error('[POST /doctor/templates] Error:', err);
    res.status(500).json({ error: 'Could not create template. Run the template migration first.', code: 'TEMPLATE_CREATE_FAILED' });
  }
});

router.get('/doctor/visits/:id', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const visitId = req.params.id;
    const { data: visit, error } = await supabase
      .from('visits')
      .select('*, patients (id, name, age, dob, conditions, medications, avatar), tasks (*)')
      .eq('id', visitId)
      .eq('doctor_id', doctorId)
      .single();

    if (error || !visit) {
      res.status(404).json({ error: 'Visit not found', code: 'VISIT_NOT_FOUND' });
      return;
    }

    res.json({ visit });
  } catch (err) {
    console.error('[GET /doctor/visits/:id] Error:', err);
    res.status(500).json({ error: 'Internal server error', code: 'VISIT_LOAD_FAILED' });
  }
});

router.get('/doctor/visits/:id/audio-url', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const { data: visit } = await supabase
      .from('visits')
      .select('audio_url')
      .eq('id', req.params.id)
      .eq('doctor_id', doctorId)
      .single();

    if (!visit?.audio_url) {
      res.status(404).json({ error: 'Recording not found', code: 'AUDIO_NOT_FOUND' });
      return;
    }

    const { data, error } = await supabase.storage
      .from('carerelay-audio')
      .createSignedUrl(visit.audio_url, 60 * 10);

    if (error) throw error;
    res.json({ url: data.signedUrl, expiresIn: 600 });
  } catch (err) {
    console.error('[GET /doctor/visits/:id/audio-url] Error:', err);
    res.status(500).json({ error: 'Could not create audio URL', code: 'AUDIO_URL_FAILED' });
  }
});

router.post('/doctor/visits/:id/tasks', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const visit = await loadDoctorVisit(req.userId!, String(req.params.id));
    if (!visit) {
      res.status(404).json({ error: 'Visit not found', code: 'VISIT_NOT_FOUND' });
      return;
    }

    const task = normalizeTaskInput(req.body, visit.id, visit.patient_id);
    const { data, error } = await supabase.from('tasks').insert(task).select().single();
    if (error) throw error;
    await recordTaskEvent(data.id, visit.patient_id, 'created', 'doctor', req.body.title);
    res.json({ task: data });
  } catch (err) {
    console.error('[POST /doctor/visits/:id/tasks] Error:', err);
    res.status(500).json({ error: 'Could not add task', code: 'TASK_ADD_FAILED' });
  }
});

router.patch('/doctor/tasks/:taskId', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const { data: existing } = await supabase
      .from('tasks')
      .select('id, patient_id, visit_id, visits!inner(doctor_id)')
      .eq('id', String(req.params.taskId))
      .single();

    if (!existing || (existing as any).visits?.doctor_id !== doctorId) {
      res.status(404).json({ error: 'Task not found', code: 'TASK_NOT_FOUND' });
      return;
    }

    const update = normalizeTaskUpdate(req.body);
    const { data, error } = await supabase
      .from('tasks')
      .update(update)
      .eq('id', String(req.params.taskId))
      .select()
      .single();

    if (error) throw error;
    await recordTaskEvent(String(req.params.taskId), (existing as any).patient_id, 'updated', 'doctor', JSON.stringify(update));
    res.json({ task: data });
  } catch (err) {
    console.error('[PATCH /doctor/tasks/:taskId] Error:', err);
    res.status(500).json({ error: 'Could not update task', code: 'TASK_UPDATE_FAILED' });
  }
});

router.post('/doctor/visits/:id/apply-template', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const visit = await loadDoctorVisit(req.userId!, String(req.params.id));
    if (!visit) {
      res.status(404).json({ error: 'Visit not found', code: 'VISIT_NOT_FOUND' });
      return;
    }

    const templateId = req.body.template_id ?? req.body.templateId;
    const pack = await loadTemplatePack(templateId);
    if (!pack) {
      res.status(404).json({ error: 'Template not found', code: 'TEMPLATE_NOT_FOUND' });
      return;
    }

    const rows = pack.tasks.map((task: TemplateTaskSeed) => normalizeTaskInput({
      ...task,
      dueWindow: task.dueWindow,
      whyItMatters: task.description || `Recommended care task from ${pack.name}.`,
      howTo: ['Follow the instructions from your care team.', 'Ask your doctor if anything is unclear.'],
      aiExtracted: false,
    }, visit.id, visit.patient_id));

    const { data, error } = await supabase.from('tasks').insert(rows).select();
    if (error) throw error;
    await safeInsert('notification_events', {
      id: uuidv4(),
      patient_id: visit.patient_id,
      doctor_id: visit.doctor_id,
      type: 'template_applied',
      title: 'Template applied',
      body: `${pack.name} added ${rows.length} tasks to the draft.`,
      created_at: new Date().toISOString(),
    });
    res.json({ tasks: data ?? [], count: rows.length });
  } catch (err) {
    console.error('[POST /doctor/visits/:id/apply-template] Error:', err);
    res.status(500).json({ error: 'Could not apply template', code: 'TEMPLATE_APPLY_FAILED' });
  }
});

router.post('/doctor/visits/:id/approve', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  req.body = {
    ...req.body,
    visit_id: req.params.id,
    approved_task_ids: req.body.approved_task_ids ?? req.body.approvedTaskIds ?? [],
    rejected_task_ids: req.body.rejected_task_ids ?? req.body.rejectedTaskIds ?? [],
    edits: req.body.edits ?? {},
  };
  res.redirect(307, '/api/approve-plan');
});

router.post('/doctor/escalations/:id/resolve', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  await updateEscalationLifecycle(req, res, 'resolved');
});

router.post('/doctor/escalations/:id/dismiss', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  await updateEscalationLifecycle(req, res, 'dismissed');
});

router.get('/patient/vitals-summary', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase.from('patients').select('id').eq('user_id', req.userId).single();
    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }
    res.json({ summary: await buildVitalsSummary(patient.id) });
  } catch (err) {
    console.error('[GET /patient/vitals-summary] Error:', err);
    res.status(500).json({ error: 'Could not load vitals summary' });
  }
});

router.get('/patient/documents/:id/download-url', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase.from('patients').select('id').eq('user_id', req.userId).single();
    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const { data: document } = await supabase
      .from('documents')
      .select('id, storage_path')
      .eq('id', req.params.id)
      .eq('patient_id', patient.id)
      .single();

    if (!document?.storage_path) {
      res.status(404).json({ error: 'Document file not found', code: 'DOCUMENT_FILE_NOT_FOUND' });
      return;
    }

    const { data, error } = await supabase.storage
      .from('carerelay-documents')
      .createSignedUrl(document.storage_path, 60 * 10);

    if (error) throw error;
    res.json({ url: data.signedUrl, expiresIn: 600 });
  } catch (err) {
    console.error('[GET /patient/documents/:id/download-url] Error:', err);
    res.status(500).json({ error: 'Could not create document URL', code: 'DOCUMENT_URL_FAILED' });
  }
});

router.post('/patient/documents/:id/share', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase
      .from('patients')
      .select('id, name, doctor_id')
      .eq('user_id', req.userId)
      .single();

    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const { data: document } = await supabase
      .from('documents')
      .select('id, name, type')
      .eq('id', req.params.id)
      .eq('patient_id', patient.id)
      .single();

    if (!document) {
      res.status(404).json({ error: 'Document not found', code: 'DOCUMENT_NOT_FOUND' });
      return;
    }

    await safeInsert('document_events', {
      id: uuidv4(),
      document_id: document.id,
      patient_id: patient.id,
      doctor_id: patient.doctor_id,
      event_type: 'shared',
      note: req.body.note ?? '',
      created_at: new Date().toISOString(),
    });

    await safeInsert('notification_events', {
      id: uuidv4(),
      patient_id: patient.id,
      doctor_id: patient.doctor_id,
      type: 'document_shared',
      title: 'Document shared',
      body: `${patient.name} shared ${document.name}`,
      created_at: new Date().toISOString(),
    });
    await safeUpdateDocument(document.id, {
      shared_at: new Date().toISOString(),
      review_status: 'shared',
    });

    await supabase.from('escalations').insert({
      id: uuidv4(),
      patient_id: patient.id,
      doctor_id: patient.doctor_id,
      severity: 'medium',
      type: 'DOCUMENT_SHARED',
      message: `${patient.name} shared ${document.type ?? 'a document'}: ${document.name}`,
      triggered_by: 'chat',
      acknowledged: false,
      created_at: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[POST /patient/documents/:id/share] Error:', err);
    res.status(500).json({ error: 'Could not share document', code: 'DOCUMENT_SHARE_FAILED' });
  }
});

router.post('/doctor/documents/:id/review', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const { data: document } = await supabase
      .from('documents')
      .select('id, patient_id, patients!inner(doctor_id)')
      .eq('id', req.params.id)
      .single();

    if (!document || (document as any).patients?.doctor_id !== doctorId) {
      res.status(404).json({ error: 'Document not found', code: 'DOCUMENT_NOT_FOUND' });
      return;
    }

    await safeInsert('document_events', {
      id: uuidv4(),
      document_id: document.id,
      patient_id: (document as any).patient_id,
      doctor_id: doctorId,
      event_type: 'reviewed',
      note: req.body.note ?? 'Reviewed by doctor',
      created_at: new Date().toISOString(),
    });
    await safeUpdateDocument(document.id, {
      review_status: 'reviewed',
      reviewed_by: doctorId,
      review_note: req.body.note ?? 'Reviewed by doctor',
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[POST /doctor/documents/:id/review] Error:', err);
    res.status(500).json({ error: 'Could not review document', code: 'DOCUMENT_REVIEW_FAILED' });
  }
});

router.get('/doctor/patients/:id/vitals-summary', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('id', req.params.id)
      .eq('doctor_id', doctorId)
      .single();
    if (!patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }
    res.json({ summary: await buildVitalsSummary(patient.id) });
  } catch (err) {
    console.error('[GET /doctor/patients/:id/vitals-summary] Error:', err);
    res.status(500).json({ error: 'Could not load vitals summary' });
  }
});

function pick(source: Record<string, unknown>, keys: string[]) {
  return keys.reduce<Record<string, unknown>>((acc, key) => {
    if (source[key] !== undefined) acc[key] = source[key];
    return acc;
  }, {});
}

function normalizeFallbackTemplates() {
  return fallbackTemplatePacks.map((pack) => ({
    ...pack,
    taskCount: pack.tasks.length,
  }));
}

async function loadTemplatePack(templateId: string) {
  const fallback = fallbackTemplatePacks.find((pack) => pack.id === templateId);
  if (fallback) return fallback;

  const { data, error } = await supabase
    .from('template_packs')
    .select('id, name, specialty, description, template_tasks (title, category, priority, due_window, description)')
    .eq('id', templateId)
    .single();

  if (error || !data) return null;
  return {
    id: data.id,
    name: data.name,
    specialty: data.specialty,
    description: data.description,
    tasks: ((data as any).template_tasks ?? []).map((task: any) => ({
      title: task.title,
      category: task.category,
      priority: task.priority,
      dueWindow: task.due_window,
      description: task.description,
    })),
  };
}

async function loadDoctorVisit(authUserId: string, visitId: string) {
  const doctorId = await getDoctorId(authUserId);
  const { data } = await supabase
    .from('visits')
    .select('id, patient_id, doctor_id')
    .eq('id', visitId)
    .eq('doctor_id', doctorId)
    .single();
  return data as null | { id: string; patient_id: string; doctor_id: string };
}

function normalizeTaskInput(input: any, visitId: string, patientId: string) {
  return {
    id: uuidv4(),
    visit_id: visitId,
    patient_id: patientId,
    title: input.title,
    description: input.description ?? '',
    category: input.category ?? 'education',
    priority: input.priority ?? 'P2',
    status: input.status ?? 'pending',
    due_date: input.dueDate ?? input.due_date ?? input.dueWindow ?? input.due_window ?? 'TBD',
    due_window: input.dueWindow ?? input.due_window ?? input.dueDate ?? input.due_date ?? 'TBD',
    recurring: input.recurring ?? false,
    recurring_frequency: input.recurringFrequency ?? input.recurring_frequency ?? null,
    why_it_matters: input.whyItMatters ?? input.why_it_matters ?? '',
    how_to: input.howTo ?? input.how_to ?? [],
    doctor_note: input.doctorNote ?? input.doctor_note ?? null,
    source_quote: input.sourceQuote ?? input.source_quote ?? null,
    source_timestamp: input.sourceTimestamp ?? input.source_timestamp ?? null,
    confidence: input.confidence ?? 1,
    ai_extracted: input.aiExtracted ?? input.ai_extracted ?? false,
    created_at: new Date().toISOString(),
  };
}

function normalizeTaskUpdate(input: any) {
  return pick({
    title: input.title,
    description: input.description,
    category: input.category,
    priority: input.priority,
    status: input.status,
    due_date: input.dueDate ?? input.due_date,
    due_window: input.dueWindow ?? input.due_window,
    recurring: input.recurring,
    recurring_frequency: input.recurringFrequency ?? input.recurring_frequency,
    why_it_matters: input.whyItMatters ?? input.why_it_matters,
    how_to: input.howTo ?? input.how_to,
    doctor_note: input.doctorNote ?? input.doctor_note,
  }, [
    'title',
    'description',
    'category',
    'priority',
    'status',
    'due_date',
    'due_window',
    'recurring',
    'recurring_frequency',
    'why_it_matters',
    'how_to',
    'doctor_note',
  ]);
}

async function updateEscalationLifecycle(req: AuthRequest, res: Response, status: 'resolved' | 'dismissed') {
  try {
    const doctorId = await getDoctorId(req.userId!);
    const lifecycleAt = new Date().toISOString();
    const baseUpdate = {
      acknowledged: true,
      acknowledged_by: doctorId,
      acknowledged_at: lifecycleAt,
      note: req.body.note ?? (status === 'dismissed' ? 'Dismissed by doctor' : 'Resolved by doctor'),
    };
    const lifecycleUpdate = {
      ...baseUpdate,
      status,
      resolved_at: status === 'resolved' ? lifecycleAt : null,
      resolved_by: status === 'resolved' ? doctorId : null,
      resolution_note: req.body.note ?? (status === 'dismissed' ? 'Dismissed by doctor' : 'Resolved by doctor'),
    };

    let { error } = await supabase
      .from('escalations')
      .update(lifecycleUpdate)
      .eq('id', req.params.id)
      .eq('doctor_id', doctorId);

    if (error && isMissingColumnError(error)) {
      const retry = await supabase
        .from('escalations')
        .update(baseUpdate)
        .eq('id', req.params.id)
        .eq('doctor_id', doctorId);
      error = retry.error;
    }

    if (error) throw error;
    await safeInsert('notification_events', {
      id: uuidv4(),
      doctor_id: doctorId,
      type: `escalation_${status}`,
      title: `Escalation ${status}`,
      body: req.body.note ?? '',
      created_at: new Date().toISOString(),
    });
    res.json({ success: true, status });
  } catch (err) {
    console.error(`[POST /doctor/escalations/:id/${status}] Error:`, err);
    res.status(500).json({ error: `Could not ${status} escalation`, code: 'ESCALATION_UPDATE_FAILED' });
  }
}

async function recordTaskEvent(taskId: string, patientId: string, eventType: string, actorType: string, note?: string) {
  await safeInsert('task_events', {
    id: uuidv4(),
    task_id: taskId,
    patient_id: patientId,
    event_type: eventType,
    actor_type: actorType,
    note,
    created_at: new Date().toISOString(),
  });
}

async function safeInsert(table: string, row: Record<string, unknown>) {
  try {
    await supabase.from(table).insert(row);
  } catch (err) {
    console.warn(`[${table}] Optional insert skipped:`, err);
  }
}

async function safeUpdateDocument(documentId: string, update: Record<string, unknown>) {
  try {
    const { error } = await supabase.from('documents').update(update).eq('id', documentId);
    if (error && !isMissingColumnError(error)) throw error;
  } catch (err) {
    console.warn('[documents] Optional document lifecycle update skipped:', err);
  }
}

async function buildVitalsSummary(patientId: string) {
  const { data: link } = await supabase
    .from('patient_vitalscan_links')
    .select('vitalscan_user_id')
    .eq('patient_id', patientId)
    .maybeSingle();
  const demoUserId = vitalScanMemory.users[0]?.id;
  const vitalScanUserId = link?.vitalscan_user_id ?? demoUserId;
  const readings = vitalScanUserId ? latestReadings(vitalScanUserId) : [];

  return {
    patientId,
    source: 'vitalscan-bridge',
    status: link?.vitalscan_user_id ? 'linked' : 'demo',
    latest: readings.map((reading: any) => ({
      vital: reading.vital,
      label: vitalLabel(reading.vital),
      value: reading.value,
      unit: vitalUnit(reading.vital),
      status: reading.status,
      measuredAt: new Date(reading.timestamp).toISOString(),
    })),
    note: link?.vitalscan_user_id
      ? 'VitalScan readings are linked to this CareRelay patient.'
      : 'Showing VitalScan demo readings until this patient is linked to a VitalScan identity.',
  };
}

function vitalLabel(vital: string) {
  const labels: Record<string, string> = {
    heart: 'Heart Rate',
    oxygen: 'Blood Oxygen',
    stress: 'Stress',
    breath: 'Breathing Rate',
    bp: 'Blood Pressure',
  };
  return labels[vital] ?? vital;
}

function vitalUnit(vital: string) {
  const units: Record<string, string> = {
    heart: 'BPM',
    oxygen: '%',
    stress: '/100',
    breath: 'rpm',
    bp: 'mmHg',
  };
  return units[vital] ?? '';
}

function isMissingColumnError(error: unknown) {
  const message = String((error as { message?: unknown })?.message ?? error).toLowerCase();
  return message.includes('column') && (message.includes('does not exist') || message.includes('schema cache'));
}

export { router as coreRouter };
