import { supabase } from '../lib/supabase';
import { latestReadings } from '../vitalscan/services/vitals.service.js';
import { memory as vitalScanMemory } from '../vitalscan/services/store.js';

export type TimelineSeverity = 'info' | 'success' | 'warning' | 'critical';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type RecoveryTimelineEvent = {
  id: string;
  type:
    | 'visit_recorded'
    | 'transcript_created'
    | 'plan_drafted'
    | 'plan_approved'
    | 'task_created'
    | 'task_completed'
    | 'task_blocked'
    | 'document_uploaded'
    | 'document_shared'
    | 'document_reviewed'
    | 'vital_recorded'
    | 'vital_abnormal'
    | 'escalation_created'
    | 'escalation_acknowledged'
    | 'escalation_resolved';
  occurredAt: string;
  title: string;
  description: string;
  severity: TimelineSeverity;
  sourceTable: string;
  sourceId: string;
  metadata?: Record<string, unknown>;
};

export type RiskFactor = {
  id: string;
  label: string;
  description: string;
  severity: TimelineSeverity;
  scoreImpact: number;
  sourceTable: string;
  sourceId: string;
};

export type RiskRadar = {
  patientId: string;
  label: 'Care follow-up risk';
  score: number;
  level: RiskLevel;
  generatedAt: string;
  summary: string;
  factors: RiskFactor[];
  recommendedActions: string[];
  evidence: Array<{
    label: string;
    sourceTable: string;
    sourceId: string;
    severity: TimelineSeverity;
  }>;
};

export type ClinicalIntelligence = {
  patientId: string;
  recoveryTimeline: RecoveryTimelineEvent[];
  riskRadar: RiskRadar;
};

type ClinicalDataset = {
  patient: any;
  visits: any[];
  tasks: any[];
  taskEvents: any[];
  documents: any[];
  documentEvents: any[];
  escalations: any[];
  emergencyMessages: any[];
  vitalsSummary: Awaited<ReturnType<typeof buildVitalsSummary>>;
};

export async function buildClinicalIntelligence(patientId: string): Promise<ClinicalIntelligence> {
  const dataset = await loadClinicalDataset(patientId);
  return {
    patientId,
    recoveryTimeline: buildRecoveryTimelineFromDataset(dataset),
    riskRadar: buildRiskRadarFromDataset(dataset),
  };
}

export async function buildRecoveryTimelineForPatient(patientId: string): Promise<RecoveryTimelineEvent[]> {
  return buildRecoveryTimelineFromDataset(await loadClinicalDataset(patientId));
}

export async function buildRiskRadarForPatient(patientId: string): Promise<RiskRadar> {
  return buildRiskRadarFromDataset(await loadClinicalDataset(patientId));
}

export async function buildVitalsSummary(patientId: string) {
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

async function loadClinicalDataset(patientId: string): Promise<ClinicalDataset> {
  const [patientRes, visitsRes, tasksRes, taskEventsRes, docsRes, docEventsRes, escalationsRes, emergencyMessagesRes, vitalsSummary] = await Promise.all([
    supabase
      .from('patients')
      .select('id, name, age, conditions, medications, risk_level, doctor_id')
      .eq('id', patientId)
      .single(),
    supabase
      .from('visits')
      .select('id, date, created_at, status, summary, transcript, audio_url, specialty')
      .eq('patient_id', patientId)
      .order('date', { ascending: false })
      .limit(20),
    supabase
      .from('tasks')
      .select('id, visit_id, title, category, priority, status, due_date, due_window, confidence, ai_extracted, completed_at, blocked_reason, created_at')
      .eq('patient_id', patientId)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false }),
    supabase
      .from('task_events')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(80),
    supabase
      .from('documents')
      .select('id, name, type, status, ai_summary, linked_task_id, shared_at, review_status, reviewed_by, review_note, uploaded_at')
      .eq('patient_id', patientId)
      .order('uploaded_at', { ascending: false })
      .limit(30),
    supabase
      .from('document_events')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('escalations')
      .select('*')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase
      .from('chat_messages')
      .select('id, role, content, created_at')
      .eq('patient_id', patientId)
      .eq('role', 'emergency')
      .order('created_at', { ascending: false })
      .limit(20),
    buildVitalsSummary(patientId),
  ]);

  if (patientRes.error || !patientRes.data) {
    throw new Error('Patient not found');
  }

  return {
    patient: patientRes.data,
    visits: visitsRes.data ?? [],
    tasks: tasksRes.data ?? [],
    taskEvents: taskEventsRes.data ?? [],
    documents: docsRes.data ?? [],
    documentEvents: docEventsRes.data ?? [],
    escalations: escalationsRes.data ?? [],
    emergencyMessages: emergencyMessagesRes.data ?? [],
    vitalsSummary,
  };
}

function buildRecoveryTimelineFromDataset(dataset: ClinicalDataset): RecoveryTimelineEvent[] {
  const events: RecoveryTimelineEvent[] = [];

  for (const visit of dataset.visits) {
    const occurredAt = visit.created_at ?? visit.date;
    if (visit.audio_url) {
      events.push(event({
        id: `visit-recorded-${visit.id}`,
        type: 'visit_recorded',
        occurredAt,
        title: 'Visit recording captured',
        description: `${dataset.patient.name}'s ${visit.specialty ?? 'clinical'} visit recording is stored for review.`,
        severity: 'info',
        sourceTable: 'visits',
        sourceId: visit.id,
      }));
    }
    if (visit.transcript) {
      events.push(event({
        id: `transcript-created-${visit.id}`,
        type: 'transcript_created',
        occurredAt,
        title: 'Transcript created',
        description: 'The consultation transcript is available for plan extraction and review.',
        severity: 'info',
        sourceTable: 'visits',
        sourceId: visit.id,
      }));
    }
    if (visit.status === 'draft') {
      events.push(event({
        id: `plan-drafted-${visit.id}`,
        type: 'plan_drafted',
        occurredAt,
        title: 'AI care plan drafted',
        description: 'Tasks were extracted and are waiting for doctor review.',
        severity: 'warning',
        sourceTable: 'visits',
        sourceId: visit.id,
      }));
    }
    if (visit.status === 'approved' || visit.status === 'sent') {
      events.push(event({
        id: `plan-approved-${visit.id}`,
        type: 'plan_approved',
        occurredAt,
        title: 'Care plan approved',
        description: 'The doctor-approved plan is visible to the patient.',
        severity: 'success',
        sourceTable: 'visits',
        sourceId: visit.id,
      }));
    }
  }

  for (const task of dataset.tasks) {
    events.push(event({
      id: `task-created-${task.id}`,
      type: 'task_created',
      occurredAt: task.created_at,
      title: 'Task added to plan',
      description: task.title,
      severity: task.priority === 'P0' || task.priority === 'P1' ? 'warning' : 'info',
      sourceTable: 'tasks',
      sourceId: task.id,
      metadata: { priority: task.priority, category: task.category, status: task.status },
    }));

    if (task.status === 'completed' && task.completed_at) {
      events.push(event({
        id: `task-completed-${task.id}`,
        type: 'task_completed',
        occurredAt: task.completed_at,
        title: 'Task completed',
        description: task.title,
        severity: 'success',
        sourceTable: 'tasks',
        sourceId: task.id,
      }));
    }
    if (task.status === 'blocked') {
      events.push(event({
        id: `task-blocked-${task.id}`,
        type: 'task_blocked',
        occurredAt: task.created_at,
        title: 'Task blocked',
        description: task.blocked_reason ? `${task.title}: ${task.blocked_reason}` : task.title,
        severity: task.priority === 'P0' || task.priority === 'P1' ? 'critical' : 'warning',
        sourceTable: 'tasks',
        sourceId: task.id,
      }));
    }
  }

  for (const taskEvent of dataset.taskEvents) {
    if (taskEvent.event_type !== 'completed' && taskEvent.event_type !== 'blocked') continue;
    events.push(event({
      id: `task-event-${taskEvent.id}`,
      type: taskEvent.event_type === 'blocked' ? 'task_blocked' : 'task_completed',
      occurredAt: taskEvent.created_at,
      title: taskEvent.event_type === 'blocked' ? 'Patient reported a blocker' : 'Patient completed a task',
      description: taskEvent.note || 'Task status changed.',
      severity: taskEvent.event_type === 'blocked' ? 'warning' : 'success',
      sourceTable: 'task_events',
      sourceId: taskEvent.id,
    }));
  }

  for (const document of dataset.documents) {
    events.push(event({
      id: `document-uploaded-${document.id}`,
      type: 'document_uploaded',
      occurredAt: document.uploaded_at,
      title: 'Document uploaded',
      description: `${document.type ?? 'Document'}: ${document.name}`,
      severity: document.status === 'processing' ? 'warning' : 'info',
      sourceTable: 'documents',
      sourceId: document.id,
    }));
    if (document.shared_at) {
      events.push(event({
        id: `document-shared-${document.id}`,
        type: 'document_shared',
        occurredAt: document.shared_at,
        title: 'Document shared with doctor',
        description: document.name,
        severity: document.review_status === 'reviewed' ? 'success' : 'warning',
        sourceTable: 'documents',
        sourceId: document.id,
      }));
    }
    if (document.review_status === 'reviewed') {
      events.push(event({
        id: `document-reviewed-${document.id}`,
        type: 'document_reviewed',
        occurredAt: document.shared_at ?? document.uploaded_at,
        title: 'Doctor reviewed document',
        description: document.review_note || document.name,
        severity: 'success',
        sourceTable: 'documents',
        sourceId: document.id,
      }));
    }
  }

  for (const documentEvent of dataset.documentEvents) {
    if (documentEvent.event_type !== 'shared' && documentEvent.event_type !== 'reviewed') continue;
    events.push(event({
      id: `document-event-${documentEvent.id}`,
      type: documentEvent.event_type === 'reviewed' ? 'document_reviewed' : 'document_shared',
      occurredAt: documentEvent.created_at,
      title: documentEvent.event_type === 'reviewed' ? 'Document review recorded' : 'Document share recorded',
      description: documentEvent.note || 'Document status changed.',
      severity: documentEvent.event_type === 'reviewed' ? 'success' : 'warning',
      sourceTable: 'document_events',
      sourceId: documentEvent.id,
    }));
  }

  for (const reading of dataset.vitalsSummary.latest) {
    const abnormal = isAbnormalVitalStatus(reading.status);
    events.push(event({
      id: `vital-${reading.vital}-${reading.measuredAt}`,
      type: abnormal ? 'vital_abnormal' : 'vital_recorded',
      occurredAt: reading.measuredAt,
      title: abnormal ? `Abnormal ${reading.label}` : `${reading.label} recorded`,
      description: `${reading.value}${reading.unit ? ` ${reading.unit}` : ''} (${reading.status})`,
      severity: abnormal ? vitalSeverity(reading.status) : 'info',
      sourceTable: 'vitalscan',
      sourceId: reading.vital,
      metadata: { source: dataset.vitalsSummary.status },
    }));
  }

  for (const escalation of dataset.escalations) {
    events.push(event({
      id: `escalation-created-${escalation.id}`,
      type: 'escalation_created',
      occurredAt: escalation.created_at,
      title: 'Escalation opened',
      description: escalation.message ?? escalation.type ?? 'Patient needs attention.',
      severity: escalation.severity === 'critical' ? 'critical' : escalation.severity === 'high' ? 'warning' : 'info',
      sourceTable: 'escalations',
      sourceId: escalation.id,
    }));
    if (escalation.acknowledged_at || escalation.acknowledged) {
      events.push(event({
        id: `escalation-acknowledged-${escalation.id}`,
        type: 'escalation_acknowledged',
        occurredAt: escalation.acknowledged_at ?? escalation.created_at,
        title: 'Doctor acknowledged escalation',
        description: escalation.note || 'Escalation acknowledged.',
        severity: 'success',
        sourceTable: 'escalations',
        sourceId: escalation.id,
      }));
    }
    if (escalation.status === 'resolved' || escalation.resolved_at) {
      events.push(event({
        id: `escalation-resolved-${escalation.id}`,
        type: 'escalation_resolved',
        occurredAt: escalation.resolved_at ?? escalation.acknowledged_at ?? escalation.created_at,
        title: 'Escalation resolved',
        description: escalation.resolution_note || 'Doctor marked this escalation resolved.',
        severity: 'success',
        sourceTable: 'escalations',
        sourceId: escalation.id,
      }));
    }
  }

  return events
    .filter((item) => Boolean(item.occurredAt))
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .slice(0, 80);
}

function buildRiskRadarFromDataset(dataset: ClinicalDataset): RiskRadar {
  const factors: RiskFactor[] = [];
  const patient = dataset.patient;

  addBaselineFactors(factors, patient);

  const openEscalations = dataset.escalations.filter((item) => !item.acknowledged && item.status !== 'resolved' && item.status !== 'dismissed');
  addOpenEscalationFactors(factors, openEscalations);

  for (const task of dataset.tasks.filter((item) => item.status === 'blocked' && (item.priority === 'P0' || item.priority === 'P1')).slice(0, 4)) {
    factors.push(riskFactor({
      id: `blocked-critical-task-${task.id}`,
      label: 'Important task is blocked',
      description: task.blocked_reason ? `${task.title}: ${task.blocked_reason}` : task.title,
      severity: task.priority === 'P0' ? 'critical' : 'warning',
      scoreImpact: task.priority === 'P0' ? 24 : 16,
      sourceTable: 'tasks',
      sourceId: task.id,
    }));
  }

  const overdueTasks = dataset.tasks.filter((item) => item.status === 'overdue');
  if (overdueTasks.length) {
    const urgentOverdue = overdueTasks.filter((item) => item.priority === 'P0' || item.priority === 'P1').length;
    factors.push(riskFactor({
      id: 'overdue-tasks',
      label: urgentOverdue ? 'Urgent tasks are overdue' : 'Tasks are overdue',
      description: `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'}${urgentOverdue ? `, including ${urgentOverdue} urgent item${urgentOverdue === 1 ? '' : 's'}` : ''}.`,
      severity: urgentOverdue ? 'critical' : 'warning',
      scoreImpact: Math.min(24, urgentOverdue * 10 + overdueTasks.length * 4),
      sourceTable: 'tasks',
      sourceId: overdueTasks[0].id,
    }));
  }

  if (dataset.emergencyMessages.length) {
    const latest = dataset.emergencyMessages[0];
    factors.push(riskFactor({
      id: `emergency-chat-${latest.id}`,
      label: 'Emergency language detected',
      description: String(latest.content ?? '').slice(0, 160),
      severity: 'critical',
      scoreImpact: 28,
      sourceTable: 'chat_messages',
      sourceId: latest.id,
    }));
  }

  const abnormalVitals = dataset.vitalsSummary.latest.filter((reading) => isAbnormalVitalStatus(reading.status));
  if (abnormalVitals.length) {
    const worst = abnormalVitals[0];
    factors.push(riskFactor({
      id: `abnormal-vitals-${worst.vital}`,
      label: 'Abnormal vitals detected',
      description: abnormalVitals.map((reading) => `${reading.label}: ${reading.value}${reading.unit} (${reading.status})`).join('; '),
      severity: abnormalVitals.some((reading) => vitalSeverity(reading.status) === 'critical') ? 'critical' : 'warning',
      scoreImpact: Math.min(22, abnormalVitals.length * 8),
      sourceTable: 'vitalscan',
      sourceId: worst.vital,
    }));
  }

  const sharedUnreviewedDocs = dataset.documents.filter((doc) => doc.review_status === 'shared' || (doc.shared_at && doc.review_status !== 'reviewed'));
  if (sharedUnreviewedDocs.length) {
    factors.push(riskFactor({
      id: `unreviewed-documents-${sharedUnreviewedDocs[0].id}`,
      label: 'Shared documents need review',
      description: `${sharedUnreviewedDocs.length} shared document${sharedUnreviewedDocs.length === 1 ? '' : 's'} have not been marked reviewed.`,
      severity: 'warning',
      scoreImpact: Math.min(12, sharedUnreviewedDocs.length * 6),
      sourceTable: 'documents',
      sourceId: sharedUnreviewedDocs[0].id,
    }));
  }

  const actionableTasks = dataset.tasks.filter((task) => task.status !== 'rejected');
  if (actionableTasks.length) {
    const completed = actionableTasks.filter((task) => task.status === 'completed').length;
    const compliance = completed / actionableTasks.length;
    if (compliance < 0.5) {
      factors.push(riskFactor({
        id: 'low-compliance',
        label: 'Low care-plan follow-through',
        description: `${completed} of ${actionableTasks.length} tasks completed.`,
        severity: 'warning',
        scoreImpact: 14,
        sourceTable: 'tasks',
        sourceId: actionableTasks[0].id,
      }));
    } else if (compliance < 0.75) {
      factors.push(riskFactor({
        id: 'moderate-compliance',
        label: 'Care-plan follow-through is slipping',
        description: `${completed} of ${actionableTasks.length} tasks completed.`,
        severity: 'info',
        scoreImpact: 7,
        sourceTable: 'tasks',
        sourceId: actionableTasks[0].id,
      }));
    }
  }

  const lowConfidenceTasks = dataset.tasks.filter((task) => task.ai_extracted && typeof task.confidence === 'number' && task.confidence < 0.7);
  if (lowConfidenceTasks.length) {
    factors.push(riskFactor({
      id: `low-confidence-plan-${lowConfidenceTasks[0].id}`,
      label: 'Care plan contains low-confidence AI items',
      description: `${lowConfidenceTasks.length} extracted task${lowConfidenceTasks.length === 1 ? '' : 's'} should be verified.`,
      severity: 'warning',
      scoreImpact: Math.min(10, lowConfidenceTasks.length * 5),
      sourceTable: 'tasks',
      sourceId: lowConfidenceTasks[0].id,
    }));
  }

  const sortedFactors = factors.sort((a, b) => b.scoreImpact - a.scoreImpact);
  const score = Math.min(100, Math.round(sortedFactors.reduce((sum, factor) => sum + factor.scoreImpact, 0)));
  const level = riskLevel(score);

  return {
    patientId: patient.id,
    label: 'Care follow-up risk',
    score,
    level,
    generatedAt: new Date().toISOString(),
    summary: riskSummary(level, sortedFactors),
    factors: sortedFactors,
    recommendedActions: recommendedActions(level, sortedFactors),
    evidence: sortedFactors.slice(0, 6).map((factor) => ({
      label: factor.label,
      sourceTable: factor.sourceTable,
      sourceId: factor.sourceId,
      severity: factor.severity,
    })),
  };
}

function addBaselineFactors(factors: RiskFactor[], patient: any) {
  if ((patient.age ?? 0) >= 75) {
    factors.push(riskFactor({
      id: 'age-75-plus',
      label: 'Older patient',
      description: `Age ${patient.age} increases follow-up complexity.`,
      severity: 'info',
      scoreImpact: 10,
      sourceTable: 'patients',
      sourceId: patient.id,
    }));
  } else if ((patient.age ?? 0) >= 65) {
    factors.push(riskFactor({
      id: 'age-65-plus',
      label: 'Older adult',
      description: `Age ${patient.age} may require closer follow-up.`,
      severity: 'info',
      scoreImpact: 6,
      sourceTable: 'patients',
      sourceId: patient.id,
    }));
  }

  if (patient.risk_level === 'high' || patient.risk_level === 'medium') {
    factors.push(riskFactor({
      id: 'baseline-risk-level',
      label: 'Existing clinic risk flag',
      description: `Clinic profile marks this patient as ${patient.risk_level} risk.`,
      severity: patient.risk_level === 'high' ? 'warning' : 'info',
      scoreImpact: patient.risk_level === 'high' ? 12 : 6,
      sourceTable: 'patients',
      sourceId: patient.id,
    }));
  }

  const conditionCount = patient.conditions?.length ?? 0;
  if (conditionCount >= 3) {
    factors.push(riskFactor({
      id: 'multiple-conditions',
      label: 'Multiple conditions',
      description: `${conditionCount} conditions are listed in the patient profile.`,
      severity: 'info',
      scoreImpact: 6,
      sourceTable: 'patients',
      sourceId: patient.id,
    }));
  }

  const medicationCount = patient.medications?.length ?? 0;
  if (medicationCount >= 5) {
    factors.push(riskFactor({
      id: 'medication-complexity',
      label: 'Medication complexity',
      description: `${medicationCount} medications are listed in the patient profile.`,
      severity: 'info',
      scoreImpact: 6,
      sourceTable: 'patients',
      sourceId: patient.id,
    }));
  }
}

function event(input: RecoveryTimelineEvent): RecoveryTimelineEvent {
  return input;
}

function addOpenEscalationFactors(factors: RiskFactor[], openEscalations: any[]) {
  const groups: Array<{
    id: string;
    label: string;
    severity: TimelineSeverity;
    scoreImpact: number;
    items: any[];
  }> = [
    {
      id: 'open-critical-escalations',
      label: 'Critical escalations are open',
      severity: 'critical',
      scoreImpact: 34,
      items: openEscalations.filter((item) => item.severity === 'critical'),
    },
    {
      id: 'open-high-escalations',
      label: 'High-priority escalations are open',
      severity: 'warning',
      scoreImpact: 24,
      items: openEscalations.filter((item) => item.severity === 'high'),
    },
    {
      id: 'open-standard-escalations',
      label: 'Open escalations need review',
      severity: 'warning',
      scoreImpact: 12,
      items: openEscalations.filter((item) => item.severity !== 'critical' && item.severity !== 'high'),
    },
  ];

  for (const group of groups) {
    if (!group.items.length) continue;

    const latest = [...group.items].sort((a, b) => {
      const aTime = new Date(a.created_at ?? a.updated_at ?? 0).getTime();
      const bTime = new Date(b.created_at ?? b.updated_at ?? 0).getTime();
      return bTime - aTime;
    })[0];
    const latestMessage = String(latest.message || latest.type || 'Patient needs attention.').replace(/\s+/g, ' ').slice(0, 140);

    factors.push(riskFactor({
      id: group.id,
      label: group.label,
      description: `${group.items.length} open escalation${group.items.length === 1 ? '' : 's'} in this group. Latest: ${latestMessage}`,
      severity: group.severity,
      scoreImpact: group.scoreImpact,
      sourceTable: 'escalations',
      sourceId: latest.id,
    }));
  }
}

function riskFactor(input: RiskFactor): RiskFactor {
  return input;
}

function riskLevel(score: number): RiskLevel {
  if (score >= 75) return 'critical';
  if (score >= 50) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

function riskSummary(level: RiskLevel, factors: RiskFactor[]) {
  if (!factors.length || level === 'low') return 'No major follow-up risks are visible from the current care data.';
  return `${factors[0].label}. ${factors[1]?.label ? `${factors[1].label}. ` : ''}Review the evidence before the next patient contact.`;
}

function recommendedActions(level: RiskLevel, factors: RiskFactor[]) {
  const actions = new Set<string>();
  if (level === 'critical') actions.add('Contact the patient or caregiver today.');
  if (level === 'high') actions.add('Review open escalations before the next clinic session.');
  if (factors.some((factor) => factor.sourceTable === 'tasks')) actions.add('Review blocked, overdue, and low-confidence tasks.');
  if (factors.some((factor) => factor.sourceTable === 'documents')) actions.add('Review shared documents and mark them reviewed.');
  if (factors.some((factor) => factor.sourceTable === 'vitalscan')) actions.add('Check the latest VitalScan reading and repeat measurement if needed.');
  if (factors.some((factor) => factor.sourceTable === 'chat_messages')) actions.add('Open chat history to inspect emergency-language context.');
  if (!actions.size) actions.add('Continue routine follow-up and monitor for new events.');
  return Array.from(actions).slice(0, 5);
}

function isAbnormalVitalStatus(status?: string) {
  const value = String(status ?? '').toLowerCase();
  return Boolean(value) && !['normal', 'excellent'].includes(value);
}

function vitalSeverity(status?: string): TimelineSeverity {
  const value = String(status ?? '').toLowerCase();
  if (value.includes('critical') || value.includes('very') || value === 'low' || value === 'elevated') return 'critical';
  if (value === 'caution' || value === 'poor') return 'warning';
  return 'info';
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
