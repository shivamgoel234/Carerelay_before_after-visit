import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requirePatient } from '../middleware/auth';
import { supabase } from '../lib/supabase';

const router = Router();

/**
 * GET /api/patient/dashboard
 * Returns everything the PatientHome screen needs in a single efficient call.
 */
router.get('/dashboard', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Get patient profile
    const { data: patient, error: pErr } = await supabase
      .from('patients')
      .select('*, doctors(id, name, specialty)')
      .eq('user_id', req.userId)
      .single();

    if (pErr || !patient) {
      res.status(404).json({ error: 'Patient profile not found. Contact your clinic.' });
      return;
    }

    const { data: approvedVisits } = await supabase
      .from('visits')
      .select('id')
      .eq('patient_id', patient.id)
      .in('status', ['approved', 'sent']);
    const approvedVisitIds = new Set((approvedVisits ?? []).map((visit: any) => visit.id));

    // Get all non-rejected tasks, but hide draft visit tasks until the plan is approved.
    const { data: allTasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('patient_id', patient.id)
      .neq('status', 'rejected')
      .order('created_at', { ascending: true });
    const tasks = (allTasks ?? []).filter((task: any) => !task.visit_id || approvedVisitIds.has(task.visit_id));

    // Get the most recent approved visit
    const { data: currentVisit } = await supabase
      .from('visits')
      .select('*')
      .eq('patient_id', patient.id)
      .eq('status', 'approved')
      .order('date', { ascending: false })
      .limit(1)
      .single();

    res.json({
      patient: {
        id: patient.id,
        name: patient.name,
        age: patient.age,
        conditions: patient.conditions,
        medications: patient.medications,
        avatar: patient.avatar,
        doctor: patient.doctors,
      },
      tasks: (tasks ?? []).map(mapTask),
      currentVisit: currentVisit ? await mapVisit(currentVisit, patient.doctors, tasks ?? []) : null,
    });
  } catch (err) {
    console.error('[GET /patient/dashboard] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/patient/notifications
 * Returns patient-facing notification events for the Tasks tab bell.
 */
router.get('/notifications', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', req.userId)
      .single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { data, error } = await supabase
      .from('notification_events')
      .select('*')
      .eq('patient_id', patient.id)
      .order('created_at', { ascending: false })
      .limit(30);

    if (error && isMissingRelationError(error)) {
      res.json({ notifications: await buildDerivedNotifications(patient.id) });
      return;
    }
    if (error) throw error;
    res.json({ notifications: (data ?? []).map(mapNotification) });
  } catch (err) {
    console.error('[GET /patient/notifications] Error:', err);
    res.status(500).json({ error: 'Could not load notifications' });
  }
});

/**
 * POST /api/patient/notifications/:id/read
 * Marks one patient notification as read.
 */
router.post('/notifications/:id/read', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', req.userId)
      .single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { error } = await supabase
      .from('notification_events')
      .update({ read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('patient_id', patient.id);

    if (error && isMissingRelationError(error)) {
      res.json({ success: true, fallback: true });
      return;
    }
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    console.error('[POST /patient/notifications/:id/read] Error:', err);
    res.status(500).json({ error: 'Could not update notification' });
  }
});

/**
 * POST /api/patient/notifications/read-all
 * Marks all patient notifications as read.
 */
router.post('/notifications/read-all', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', req.userId)
      .single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { error } = await supabase
      .from('notification_events')
      .update({ read_at: new Date().toISOString() })
      .eq('patient_id', patient.id)
      .is('read_at', null);

    if (error && isMissingRelationError(error)) {
      res.json({ success: true, fallback: true });
      return;
    }
    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    console.error('[POST /patient/notifications/read-all] Error:', err);
    res.status(500).json({ error: 'Could not update notifications' });
  }
});

/**
 * GET /api/patient/visits/:id/audio-url
 * Returns a patient-safe signed URL for the approved visit recording.
 */
router.get('/visits/:id/audio-url', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { data: patient } = await supabase
      .from('patients')
      .select('id')
      .eq('user_id', req.userId)
      .single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { data: visit } = await supabase
      .from('visits')
      .select('id, audio_url')
      .eq('id', req.params.id)
      .eq('patient_id', patient.id)
      .in('status', ['approved', 'sent'])
      .single();

    if (!visit?.audio_url) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }

    const audioUrl = await createAudioSignedUrl(visit.audio_url);
    if (!audioUrl) {
      res.status(500).json({ error: 'Could not create recording URL' });
      return;
    }

    res.json({ url: audioUrl, expiresIn: 600 });
  } catch (err) {
    console.error('[GET /patient/visits/:id/audio-url] Error:', err);
    res.status(500).json({ error: 'Could not load visit recording' });
  }
});

/**
 * POST /api/patient/complete-task
 * Body: { task_id: string, note?: string }
 */
router.post('/complete-task', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { task_id, note } = req.body;
    if (!task_id) { res.status(400).json({ error: 'task_id required' }); return; }

    // Verify task belongs to this patient
    const { data: patient } = await supabase
      .from('patients').select('id').eq('user_id', req.userId).single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { error } = await supabase
      .from('tasks')
      .update({
        status: 'completed',
        completed_at: new Date().toISOString(),
        blocked_reason: null,
      })
      .eq('id', task_id)
      .eq('patient_id', patient.id); // Security: ensure patient owns this task

    if (error) throw error;
    await safeInsert('task_events', {
      id: uuidv4(),
      task_id,
      patient_id: patient.id,
      event_type: 'completed',
      actor_type: 'patient',
      note: note ?? null,
      created_at: new Date().toISOString(),
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[POST /patient/complete-task] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/patient/block-task
 * Patient reports they can't do a task today — records reason
 */
router.post('/block-task', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { task_id, reason } = req.body;
    if (!task_id || !reason) { res.status(400).json({ error: 'task_id and reason required' }); return; }

    const { data: patient } = await supabase
      .from('patients').select('id, doctor_id, name').eq('user_id', req.userId).single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    await supabase.from('tasks').update({
      status: 'blocked',
      blocked_reason: reason,
    }).eq('id', task_id).eq('patient_id', patient.id);
    await safeInsert('task_events', {
      id: uuidv4(),
      task_id,
      patient_id: patient.id,
      event_type: 'blocked',
      actor_type: 'patient',
      note: reason,
      created_at: new Date().toISOString(),
    });
    await safeInsert('notification_events', {
      id: uuidv4(),
      patient_id: patient.id,
      doctor_id: patient.doctor_id,
      type: 'task_blocked',
      title: 'Task blocked',
      body: `${patient.name} reported a blocked task.`,
      created_at: new Date().toISOString(),
    });

    // Auto-escalate if it's a P0 or P1 task that got blocked
    const { data: task } = await supabase
      .from('tasks').select('priority, title').eq('id', task_id).single();

    if (task && (task.priority === 'P0' || task.priority === 'P1')) {
      await supabase.from('escalations').insert({
        id: uuidv4(),
        patient_id: patient.id,
        doctor_id: patient.doctor_id,
        severity: task.priority === 'P0' ? 'critical' : 'high',
        type: 'CRITICAL_TASK_BLOCKED',
        message: `${patient.name} reported they cannot complete "${task.title}": ${reason}`,
        triggered_by: 'task_overdue',
        acknowledged: false,
        created_at: new Date().toISOString(),
      });
    }

    res.json({ success: true });
  } catch (err) {
    console.error('[POST /patient/block-task] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ── Mappers: DB rows → frontend-compatible shapes ──────────────────────────

function mapTask(t: any) {
  return {
    id: t.id,
    title: t.title,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    dueDate: t.due_date,
    dueWindow: t.due_window,
    recurring: t.recurring,
    recurringFrequency: t.recurring_frequency,
    whyItMatters: t.why_it_matters,
    howTo: t.how_to,
    doctorNote: t.doctor_note,
    sourceQuote: t.source_quote,
    sourceTimestamp: t.source_timestamp,
    completedAt: t.completed_at
      ? new Date(t.completed_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
      : undefined,
    blockedReason: t.blocked_reason,
    confidence: t.confidence,
    aiExtracted: t.ai_extracted,
  };
}

async function mapVisit(v: any, doctor?: any, allTasks: any[] = []) {
  const durationSec = v.duration_seconds ?? 0;
  const durationStr = durationSec > 0
    ? `${Math.floor(durationSec / 60)} minutes`
    : 'Unknown duration';
  const visitTasks = allTasks.filter((task: any) => task.visit_id === v.id);
  const audioUrl = v.audio_url ? await createAudioSignedUrl(v.audio_url) : undefined;

  return {
    id: v.id,
    date: new Date(v.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
    specialty: v.specialty,
    summary: v.summary,
    diagnoses: v.diagnoses ?? [],
    medications: v.medications_changed ?? [],
    tests: v.tests_ordered ?? [],
    doctor: doctor?.name ?? 'Your Doctor',
    specialty_label: doctor?.specialty ?? v.specialty,
    duration: durationStr,
    audioUrl,
    hasRecording: Boolean(v.audio_url),
    transcript: v.transcript ?? '',
    conversation: buildConversation(v.transcript ?? ''),
    summaryHighlights: buildSummaryHighlights(v, visitTasks),
    nextSteps: buildNextSteps(visitTasks),
    tasks: visitTasks.map(mapTask),
  };
}

function mapNotification(n: any) {
  return {
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body ?? '',
    readAt: n.read_at ?? undefined,
    createdAt: n.created_at,
  };
}

function buildConversation(transcript: string) {
  const lines = transcript
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length && transcript.trim()) {
    return splitIntoChunks(transcript.trim()).map((content, index) => ({
      speaker: index === 0 ? 'Conversation' : 'Visit discussion',
      content,
    }));
  }

  return lines.flatMap((line) => {
    const match = line.match(/^(doctor|dr\.?|patient|pt|nurse|clinician|provider|carlos)\s*:\s*(.+)$/i);
    if (match) {
      return [{ speaker: normalizeSpeaker(match[1]), content: match[2].trim() }];
    }
    return splitIntoChunks(line).map((content) => ({ speaker: 'Conversation', content }));
  });
}

function splitIntoChunks(text: string) {
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    chunks.push(sentences.slice(i, i + 3).join(' '));
  }
  return chunks.length ? chunks : [text];
}

function normalizeSpeaker(raw: string) {
  const value = raw.toLowerCase();
  if (value.startsWith('dr') || value.includes('doctor') || value.includes('clinician') || value.includes('provider')) return 'Doctor';
  if (value.includes('nurse')) return 'Nurse';
  return 'Patient';
}

function buildSummaryHighlights(v: any, visitTasks: any[]) {
  const highlights: string[] = [];
  const diagnoses = Array.isArray(v.diagnoses) ? v.diagnoses : [];
  const medications = Array.isArray(v.medications_changed) ? v.medications_changed : [];
  const tests = Array.isArray(v.tests_ordered) ? v.tests_ordered : [];

  if (v.summary) highlights.push(v.summary);
  if (diagnoses.length) highlights.push(`Discussed ${diagnoses.map((d: any) => d.term).filter(Boolean).join(', ')}.`);
  if (medications.length) highlights.push(`Reviewed medication changes: ${medications.map((m: any) => `${m.name ?? 'Medication'} ${m.dose ?? ''}`.trim()).join(', ')}.`);
  if (tests.length) highlights.push(`Ordered or discussed tests: ${tests.map((t: any) => t.name).filter(Boolean).join(', ')}.`);
  if (visitTasks.length) highlights.push(`Your care plan includes ${visitTasks.length} follow-up task${visitTasks.length === 1 ? '' : 's'} from this visit.`);

  return highlights.filter(Boolean);
}

function buildNextSteps(visitTasks: any[]) {
  return visitTasks
    .filter((task: any) => task.status !== 'completed' && task.status !== 'rejected')
    .slice(0, 5)
    .map((task: any) => ({
      id: task.id,
      title: task.title,
      dueDate: task.due_date ?? task.due_window ?? 'TBD',
      priority: task.priority,
    }));
}

async function createAudioSignedUrl(audioPath: string) {
  try {
    const { data, error } = await supabase.storage
      .from('carerelay-audio')
      .createSignedUrl(audioPath, 60 * 10);
    if (error) throw error;
    return data.signedUrl;
  } catch (err) {
    console.warn('[visits] Could not create audio signed URL:', err);
    return undefined;
  }
}

async function safeInsert(table: string, row: Record<string, unknown>) {
  try {
    await supabase.from(table).insert(row);
  } catch (err) {
    console.warn(`[${table}] Optional insert skipped:`, err);
  }
}

async function buildDerivedNotifications(patientId: string) {
  const [visitsRes, tasksRes, docsRes] = await Promise.all([
    supabase
      .from('visits')
      .select('id, summary, status, date, created_at')
      .eq('patient_id', patientId)
      .in('status', ['approved', 'sent'])
      .order('date', { ascending: false })
      .limit(5),
    supabase
      .from('tasks')
      .select('id, title, priority, status, created_at')
      .eq('patient_id', patientId)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('documents')
      .select('id, name, status, review_status, uploaded_at, shared_at')
      .eq('patient_id', patientId)
      .order('uploaded_at', { ascending: false })
      .limit(5),
  ]);

  const notifications = [
    ...((visitsRes.data ?? []).map((visit: any) => ({
      id: `visit-${visit.id}`,
      type: 'care_plan_approved',
      title: 'Care plan available',
      body: visit.summary ? String(visit.summary).slice(0, 140) : 'Your doctor approved a visit plan.',
      readAt: new Date(visit.created_at ?? visit.date).toISOString(),
      createdAt: visit.date ?? visit.created_at,
    }))),
    ...((tasksRes.data ?? [])
      .filter((task: any) => task.priority === 'P0' || task.priority === 'P1' || task.status === 'overdue')
      .map((task: any) => ({
        id: `task-${task.id}`,
        type: 'task_attention',
        title: task.status === 'overdue' ? 'Task overdue' : 'Important task',
        body: task.title,
        readAt: new Date(task.created_at).toISOString(),
        createdAt: task.created_at,
      }))),
    ...((docsRes.data ?? []).map((doc: any) => ({
      id: `document-${doc.id}`,
      type: 'document_status',
      title: doc.review_status === 'reviewed' ? 'Document reviewed' : doc.shared_at ? 'Document shared' : 'Document uploaded',
      body: doc.name,
      readAt: new Date(doc.uploaded_at).toISOString(),
      createdAt: doc.shared_at ?? doc.uploaded_at,
    }))),
  ];

  return notifications
    .filter((item) => item.createdAt)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 30);
}

function isMissingRelationError(error: unknown) {
  const message = String((error as { message?: unknown })?.message ?? error).toLowerCase();
  const code = String((error as { code?: unknown })?.code ?? '');
  return code === 'PGRST205' || (message.includes('could not find') && message.includes('schema cache'));
}

export { router as patientRouter };
