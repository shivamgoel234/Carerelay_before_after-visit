import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requireDoctor, getDoctorId } from '../middleware/auth';
import { supabase } from '../lib/supabase';

const router = Router();

/**
 * POST /api/approve-plan
 * Body: { visit_id, approved_task_ids[], rejected_task_ids[], edits: Record<taskId, Partial<Task>> }
 *
 * Doctor finalises plan review:
 *   1. Apply any doctor edits to individual tasks
 *   2. Mark approved tasks status = 'pending' (visible to patient)
 *   3. Mark rejected tasks status = 'rejected' (hidden from patient)
 *   4. Mark visit status = 'approved'
 */
router.post('/approve-plan', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { visit_id, approved_task_ids, rejected_task_ids, edits } = req.body;
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    if (!visit_id || !approved_task_ids) {
      res.status(400).json({ error: 'visit_id and approved_task_ids are required' });
      return;
    }

    // Verify this visit belongs to this doctor
    const { data: visit, error: visitError } = await supabase
      .from('visits')
      .select('id, patient_id, doctor_id')
      .eq('id', visit_id)
      .single();

    if (visitError || !visit || visit.doctor_id !== doctorId) {
      res.status(403).json({ error: 'Visit not found or access denied' });
      return;
    }

    // Apply doctor edits to individual tasks (title tweaks, priority changes, notes)
    if (edits && typeof edits === 'object') {
      for (const [taskId, changes] of Object.entries(edits)) {
        const { error } = await supabase
          .from('tasks')
          .update(changes as object)
          .eq('id', taskId)
          .eq('visit_id', visit_id);
        if (error) throw error;
      }
    }

    // Approve tasks — these become visible to the patient
    if (approved_task_ids.length > 0) {
      const { error } = await supabase
        .from('tasks')
        .update({ status: 'pending' })
        .in('id', approved_task_ids)
        .eq('visit_id', visit_id);
      if (error) throw error;
    }

    // Reject tasks — hidden from patient
    if (rejected_task_ids && rejected_task_ids.length > 0) {
      const { error } = await supabase
        .from('tasks')
        .update({ status: 'rejected' })
        .in('id', rejected_task_ids)
        .eq('visit_id', visit_id);
      if (error) throw error;
    }

    // Mark visit as approved
    const { error: visitUpdateError } = await supabase
      .from('visits')
      .update({ status: 'approved' })
      .eq('id', visit_id);
    if (visitUpdateError) throw visitUpdateError;

    // Update patient's last_visit_id
    const { error: patientUpdateError } = await supabase
      .from('patients')
      .update({ last_visit_id: visit_id })
      .eq('id', visit.patient_id);
    if (patientUpdateError) throw patientUpdateError;

    await safeInsert('notification_events', {
      id: uuidv4(),
      patient_id: visit.patient_id,
      doctor_id: doctorId,
      type: 'care_plan_approved',
      title: 'New care plan ready',
      body: `${approved_task_ids.length} task${approved_task_ids.length === 1 ? '' : 's'} from your visit are ready to review.`,
      created_at: new Date().toISOString(),
    });

    res.json({
      success: true,
      approved_count: approved_task_ids.length,
      rejected_count: rejected_task_ids?.length ?? 0,
    });

  } catch (err) {
    console.error('[POST /approve-plan] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/pending-drafts
 * Returns all pending plan drafts for the logged-in doctor's inbox
 */
router.get('/pending-drafts', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const { data: visits, error } = await supabase
      .from('visits')
      .select(`
        id, date, status, specialty, created_at,
        patients (id, name, age, dob, conditions, medications, avatar),
        tasks (id, title, category, priority, confidence, source_quote, source_timestamp, recurring, recurring_frequency, due_date, due_window, ai_extracted)
      `)
      .eq('doctor_id', doctorId)
      .eq('status', 'draft')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Shape the response to match the frontend's pendingPlanDrafts format
    const drafts = (visits ?? []).map((v: any) => {
      const tasks = v.tasks ?? [];
      return {
        id: v.id,
        patient: v.patients,
        visitDate: new Date(v.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        visitType: v.specialty,
        taskCount: tasks.length,
        tasks,
        p0Count: tasks.filter((t: any) => t.priority === 'P0').length,
        p1Count: tasks.filter((t: any) => t.priority === 'P1').length,
        confidence: tasks.reduce((sum: number, t: any) => sum + (t.confidence ?? 0.9), 0) / Math.max(tasks.length, 1),
        transcriptQuality: 'Good audio quality',
        receivedAgo: getTimeAgo(v.created_at),
        duration: '–',
      };
    });

    res.json({ drafts });
  } catch (err) {
    console.error('[GET /pending-drafts] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

async function safeInsert(table: string, row: Record<string, unknown>) {
  try {
    await supabase.from(table).insert(row);
  } catch (err) {
    console.warn(`[${table}] Optional insert skipped:`, err);
  }
}

export { router as planRouter };
