import { Router, Response } from 'express';
import { AuthRequest, authenticate, requireDoctor, getDoctorId } from '../middleware/auth';
import { supabase } from '../lib/supabase';
import { openRouterJson } from '../lib/openrouter';
import { buildPreVisitSummaryPrompt } from '../prompts';
import {
  buildClinicalIntelligence,
  buildRecoveryTimelineForPatient,
  buildRiskRadarForPatient,
} from '../services/clinicalIntelligence';
const router = Router();

/**
 * GET /api/doctor/dashboard
 * Returns all KPIs + recent data the doctor dashboard needs in one call.
 */
router.get('/dashboard', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    // Fetch patients for this doctor
    const { data: patients } = await supabase
      .from('patients')
      .select('id, name, age, conditions, risk_level, avatar, last_visit_id')
      .eq('doctor_id', doctorId);

    const patientIds = (patients ?? []).map((p: any) => p.id);

    // Task stats per patient
    const { data: allTasks } = await supabase
      .from('tasks')
      .select('patient_id, status, priority')
      .in('patient_id', patientIds)
      .neq('status', 'rejected');

    // Open (unacknowledged) escalations
    const { data: escalations } = await supabase
      .from('escalations')
      .select('*')
      .eq('doctor_id', doctorId)
      .order('created_at', { ascending: false });

    // Pending plan drafts count
    const { data: pendingVisits } = await supabase
      .from('visits')
      .select('id')
      .eq('doctor_id', doctorId)
      .eq('status', 'draft');

    // Compute KPIs
    const tasksByPatient: Record<string, { completed: number; total: number; overdue: number }> = {};
    for (const pid of patientIds) {
      const ptTasks = (allTasks ?? []).filter((t: any) => t.patient_id === pid);
      tasksByPatient[pid] = {
        total: ptTasks.length,
        completed: ptTasks.filter((t: any) => t.status === 'completed').length,
        overdue: ptTasks.filter((t: any) => t.status === 'overdue').length,
      };
    }

    const patientCount = patients?.length ?? 0;
    const avgCompliance = patientCount > 0
      ? Math.round(
          Object.values(tasksByPatient).reduce((sum, s) =>
            sum + (s.total > 0 ? (s.completed / s.total) * 100 : 0), 0
          ) / patientCount
        )
      : 0;

    const riskSummaries = await Promise.all(
      patientIds.map(async (patientId: string) => {
        try {
          const radar = await buildRiskRadarForPatient(patientId);
          return [
            patientId,
            {
              score: radar.score,
              level: radar.level,
              label: radar.label,
              topReason: radar.factors[0]?.label ?? radar.summary,
            },
          ] as const;
        } catch (err) {
          console.warn('[GET /doctor/dashboard] Risk radar fallback:', err);
          return [patientId, null] as const;
        }
      })
    );
    const riskByPatient = new Map(riskSummaries);

    res.json({
      kpis: {
        avgCompliance,
        activePatients: patientCount,
        openEscalations: (escalations ?? []).filter((e: any) => !e.acknowledged).length,
        pendingReview: pendingVisits?.length ?? 0,
      },
      patients: (patients ?? []).map((p: any) => ({
        ...p,
        stats: tasksByPatient[p.id] ?? { completed: 0, total: 0, overdue: 0 },
        riskRadar: riskByPatient.get(p.id) ?? undefined,
      })),
      escalations: (escalations ?? []).slice(0, 10),
    });
  } catch (err) {
    console.error('[GET /doctor/dashboard] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/doctor/patients
 * Full patient list with task stats for the Patient Portfolio screen.
 */
router.get('/patients', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const { data: patients, error } = await supabase
      .from('patients')
      .select('*')
      .eq('doctor_id', doctorId);

    if (error) throw error;
    res.json({ patients: patients ?? [] });
  } catch (err) {
    console.error('[GET /doctor/patients] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/doctor/acknowledge-escalation
 * Body: { escalation_id: string, note?: string }
 */
router.post('/acknowledge-escalation', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { escalation_id, note } = req.body;
    if (!escalation_id) { res.status(400).json({ error: 'escalation_id required' }); return; }

    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const update = {
      acknowledged: true,
      acknowledged_by: doctorId,
      acknowledged_at: new Date().toISOString(),
      status: 'acknowledged',
      ...(note ? { note } : {}),
    };
    const fallbackUpdate = {
      acknowledged: true,
      acknowledged_by: doctorId,
      acknowledged_at: update.acknowledged_at,
      ...(note ? { note } : {}),
    };

    let { error } = await supabase
      .from('escalations')
      .update(update)
      .eq('id', escalation_id)
      .eq('doctor_id', doctorId); // Security: doctor can only ack their own patient escalations

    if (error && isMissingColumnError(error)) {
      const retry = await supabase
        .from('escalations')
        .update(fallbackUpdate)
        .eq('id', escalation_id)
        .eq('doctor_id', doctorId);
      error = retry.error;
    }

    if (error) throw error;
    res.json({ success: true });
  } catch (err) {
    console.error('[POST /doctor/acknowledge-escalation] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/doctor/patients/:id
 * Full profile for a single patient including tasks and visits.
 */
router.get('/patients/:id', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = req.params.id;
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    // Verify patient belongs to this doctor
    const { data: patient, error } = await supabase
      .from('patients')
      .select('*')
      .eq('id', patientId)
      .eq('doctor_id', doctorId)
      .single();

    if (error || !patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    // Get active tasks for this patient
    const { data: tasks } = await supabase
      .from('tasks')
      .select('*')
      .eq('patient_id', patientId)
      .neq('status', 'rejected');

    // Get past visits
    const { data: visits } = await supabase
      .from('visits')
      .select('*')
      .eq('patient_id', patientId)
      .order('date', { ascending: false });

    // Get escalations
    const { data: escalations } = await supabase
      .from('escalations')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false });

    res.json({
      patient,
      tasks: tasks ?? [],
      visits: visits ?? [],
      escalations: escalations ?? [],
    });
  } catch (err) {
    console.error('[GET /doctor/patients/:id] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/patients/:id/recovery-timeline', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = String(req.params.id);
    const patient = await loadDoctorPatient(req.userId!, patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found or unauthorized' });
      return;
    }

    const events = await buildRecoveryTimelineForPatient(patientId);
    res.json({ events });
  } catch (err) {
    console.error('[GET /doctor/patients/:id/recovery-timeline] Error:', err);
    res.status(500).json({ error: 'Could not load recovery timeline' });
  }
});

router.get('/patients/:id/risk-radar', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = String(req.params.id);
    const patient = await loadDoctorPatient(req.userId!, patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found or unauthorized' });
      return;
    }

    const riskRadar = await buildRiskRadarForPatient(patientId);
    res.json({ riskRadar });
  } catch (err) {
    console.error('[GET /doctor/patients/:id/risk-radar] Error:', err);
    res.status(500).json({ error: 'Could not load risk radar' });
  }
});

router.get('/patients/:id/clinical-intelligence', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = String(req.params.id);
    const patient = await loadDoctorPatient(req.userId!, patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient not found or unauthorized' });
      return;
    }

    const intelligence = await buildClinicalIntelligence(patientId);
    res.json(intelligence);
  } catch (err) {
    console.error('[GET /doctor/patients/:id/clinical-intelligence] Error:', err);
    res.status(500).json({ error: 'Could not load clinical intelligence' });
  }
});

/**
 * GET /api/doctor/patients/:id/chat
 * Returns all chat messages for a patient (doctor reads patient's AI conversations)
 */
router.get('/patients/:id/chat', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = req.params.id;
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    // Verify patient belongs to this doctor
    const { data: patient, error } = await supabase
      .from('patients')
      .select('id')
      .eq('id', patientId)
      .eq('doctor_id', doctorId)
      .single();

    if (error || !patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const { data: messages } = await supabase
      .from('chat_messages')
      .select('id, role, content, created_at, visit_id')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(50); // Get recent 50 messages

    res.json({ messages: messages ?? [] });
  } catch (err) {
    console.error('[GET /doctor/patients/:id/chat] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * GET /api/doctor/patients/:id/documents
 * Returns all documents uploaded by the patient
 */
router.get('/patients/:id/documents', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const patientId = req.params.id;
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    // Verify patient belongs to this doctor
    const { data: patient, error } = await supabase
      .from('patients')
      .select('id')
      .eq('id', patientId)
      .eq('doctor_id', doctorId)
      .single();

    if (error || !patient) {
      res.status(404).json({ error: 'Patient not found' });
      return;
    }

    const { data: documents } = await supabase
      .from('documents')
      .select('*')
      .eq('patient_id', patientId)
      .order('uploaded_at', { ascending: false });

    res.json({ documents: documents ?? [] });
  } catch (err) {
    console.error('[GET /doctor/patients/:id/documents] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /api/doctor/patients/:id/pre-visit-summary
 * Generates an AI summary of the patient's current compliance and active tasks.
 */
router.post('/patients/:id/pre-visit-summary', authenticate, requireDoctor, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const doctorId = await getDoctorId(req.userId!);
    if (!doctorId) {
      res.status(404).json({ error: 'Doctor profile not found' });
      return;
    }

    const patientId = req.params.id;

    // Verify ownership
    const { data: patient } = await supabase
      .from('patients')
      .select('*')
      .eq('id', patientId)
      .eq('doctor_id', doctorId)
      .single();

    if (!patient) {
      res.status(404).json({ error: 'Patient not found or unauthorized' });
      return;
    }

    // Fetch required data in parallel
    const [tasksRes, visitsRes, escalationsRes] = await Promise.all([
      supabase.from('tasks').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(20),
      supabase.from('visits').select('*').eq('patient_id', patientId).order('date', { ascending: false }).limit(5),
      supabase.from('escalations').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }).limit(5)
    ]);

    const tasks = tasksRes.data || [];
    const visits = visitsRes.data || [];
    const escalations = escalationsRes.data || [];

    const completed = tasks.filter((t: any) => t.status === 'completed').length;
    const total = tasks.length || 1;
    const compliancePercent = Math.round((completed / total) * 100);

    const prompt = buildPreVisitSummaryPrompt(
      { name: patient.name, age: patient.age || 0, conditions: patient.conditions || [], medications: patient.medications || [] },
      tasks.map((t: any) => ({ title: t.title, status: t.status, priority: t.priority, category: t.category })),
      visits.map((v: any) => ({ date: v.date, summary: v.summary || 'No summary', specialty: v.specialty || 'General' })),
      escalations.map((e: any) => ({ message: e.message, severity: e.severity, created_at: e.created_at })),
      compliancePercent
    );

    const text = await openRouterJson(prompt, { temperature: 0.1, maxTokens: 1800 });
    const summary = JSON.parse(cleanJsonResponse(text));

    res.json(summary);
  } catch (err) {
    console.error('[POST /doctor/patients/:id/pre-visit-summary] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

function cleanJsonResponse(raw: string): string {
  return raw.trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function loadDoctorPatient(authUserId: string, patientId: string) {
  const doctorId = await getDoctorId(authUserId);
  const { data } = await supabase
    .from('patients')
    .select('id')
    .eq('id', patientId)
    .eq('doctor_id', doctorId)
    .single();
  return data;
}

function isMissingColumnError(error: unknown) {
  const message = String((error as { message?: unknown })?.message ?? error).toLowerCase();
  return message.includes('column') && (message.includes('does not exist') || message.includes('schema cache'));
}

export { router as doctorRouter };
