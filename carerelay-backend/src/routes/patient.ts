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
      currentVisit: currentVisit ? mapVisit(currentVisit, patient.doctors) : null,
    });
  } catch (err) {
    console.error('[GET /patient/dashboard] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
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
        blocked_reason: note ?? null,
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

function mapVisit(v: any, doctor?: any) {
  const durationSec = v.duration_seconds ?? 0;
  const durationStr = durationSec > 0
    ? `${Math.floor(durationSec / 60)} minutes`
    : 'Unknown duration';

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
  };
}

async function safeInsert(table: string, row: Record<string, unknown>) {
  try {
    await supabase.from(table).insert(row);
  } catch (err) {
    console.warn(`[${table}] Optional insert skipped:`, err);
  }
}

export { router as patientRouter };
