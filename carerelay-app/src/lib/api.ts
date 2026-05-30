/**
 * CareRelay API Client
 * All calls to the Express backend go through this file.
 * Automatically attaches Supabase JWT to every request.
 */
import { getAuthToken } from './supabase';
import type { Escalation, PreVisitSummary, Task, Visit } from '../types';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export interface PatientDashboardPatient {
  id: string;
  name: string;
  age: number;
  conditions: string[];
  medications: string[];
  avatar: string;
  doctor?: {
    id: string;
    name: string;
    specialty: string;
  };
}

export interface PatientDashboardResponse {
  patient: PatientDashboardPatient;
  tasks: Task[];
  currentVisit: Visit | null;
}

export interface ChatHistoryMessage {
  id: string;
  role: 'user' | 'assistant' | 'emergency';
  content: string;
  created_at: string;
  visit_id?: string;
}

export interface DoctorTaskStats {
  completed: number;
  total: number;
  overdue: number;
}

export interface DoctorPatientRecord {
  id: string;
  name: string;
  age: number;
  avatar: string;
  conditions: string[];
  risk_level: 'low' | 'medium' | 'high';
  dob?: string;
  medications?: string[];
  phone?: string;
  created_at?: string;
  last_visit_id?: string | null;
  last_visit_date?: string | null;
  stats: DoctorTaskStats;
}

export interface DoctorDashboardKpis {
  avgCompliance: number;
  activePatients: number;
  openEscalations: number;
  pendingReview: number;
}

export interface DoctorDashboardResponse {
  kpis: DoctorDashboardKpis;
  patients: DoctorPatientRecord[];
  escalations: Escalation[];
}

export interface PendingDraftPatient {
  id: string;
  name: string;
  age: number;
  dob: string;
  conditions: string[];
  medications: string[];
  avatar: string;
}

export interface PendingDraft {
  id: string;
  patient: PendingDraftPatient;
  visitDate: string;
  visitType: string;
  taskCount: number;
  tasks: Task[];
  p0Count: number;
  p1Count: number;
  confidence: number;
  transcriptQuality: string;
  receivedAgo: string;
  duration: string;
}

export interface DoctorEscalationRecord {
  id: string;
  patient_id: string;
  severity: Escalation['severity'];
  type: string;
  message: string;
  acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
  created_at: string;
}

export interface DoctorPatientDetailTask extends Task {
  created_at?: string;
  completed_at?: string;
}

export interface DoctorPatientDetailResponse {
  patient: DoctorPatientRecord;
  tasks: DoctorPatientDetailTask[];
  visits: Visit[];
  escalations: DoctorEscalationRecord[];
}

type RawTaskRecord = {
  id: string;
  title: string;
  description?: string | null;
  category: Task['category'];
  priority: Task['priority'];
  status?: Task['status'] | 'rejected';
  due_date?: string | null;
  due_window?: string | null;
  recurring?: boolean | null;
  recurring_frequency?: Task['recurringFrequency'] | null;
  why_it_matters?: string | null;
  how_to?: string[] | null;
  doctor_note?: string | null;
  source_quote?: string | null;
  source_timestamp?: string | null;
  completed_at?: string | null;
  blocked_reason?: string | null;
  confidence?: number | null;
  ai_extracted?: boolean | null;
  created_at?: string | null;
};

type RawPendingDraft = {
  id: string;
  patient: PendingDraftPatient;
  visitDate: string;
  visitType: string;
  taskCount: number;
  tasks: RawTaskRecord[];
  p0Count: number;
  p1Count: number;
  confidence: number;
  transcriptQuality: string;
  receivedAgo: string;
  duration: string;
};

type RawDoctorDashboardPatient = Omit<DoctorPatientRecord, 'stats'> & {
  stats?: Partial<DoctorTaskStats>;
};

type RawDoctorDashboardResponse = {
  kpis: DoctorDashboardKpis;
  patients: RawDoctorDashboardPatient[];
  escalations: Array<DoctorEscalationRecord & { patientName?: string }>;
};

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function mapTaskRecord(task: RawTaskRecord): Task {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    category: task.category,
    priority: task.priority,
    status: task.status && task.status !== 'rejected' ? task.status : 'pending',
    dueDate: task.due_date ?? task.due_window ?? 'TBD',
    dueWindow: task.due_window ?? undefined,
    recurring: task.recurring ?? false,
    recurringFrequency: task.recurring_frequency ?? undefined,
    whyItMatters: task.why_it_matters ?? '',
    howTo: task.how_to ?? [],
    doctorNote: task.doctor_note ?? undefined,
    sourceQuote: task.source_quote ?? undefined,
    sourceTimestamp: task.source_timestamp ?? undefined,
    completedAt: task.completed_at ? formatTime(task.completed_at) : undefined,
    blockedReason: task.blocked_reason ?? undefined,
    confidence: task.confidence ?? undefined,
    aiExtracted: task.ai_extracted ?? undefined,
  };
}

function mapDoctorPatientRecord(patient: RawDoctorDashboardPatient): DoctorPatientRecord {
  return {
    ...patient,
    stats: {
      completed: patient.stats?.completed ?? 0,
      total: patient.stats?.total ?? 0,
      overdue: patient.stats?.overdue ?? 0,
    },
  };
}

function mapEscalationRecord(
  escalation: DoctorEscalationRecord & { patientName?: string },
  patientName: string
): Escalation {
  return {
    id: escalation.id,
    patientId: escalation.patient_id,
    patientName: escalation.patientName ?? patientName,
    severity: escalation.severity,
    type: escalation.type,
    message: escalation.message,
    time: formatTime(escalation.created_at),
    acknowledged: escalation.acknowledged,
    acknowledgedBy: escalation.acknowledged_by,
    acknowledgedAt: escalation.acknowledged_at,
  };
}

async function authHeaders(): Promise<HeadersInit> {
  const token = await getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ── Patient APIs ─────────────────────────────────────────────────────────────

export async function getPatientDashboard() {
  const res = await fetch(`${BASE_URL}/api/patient/dashboard`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<PatientDashboardResponse>;
}

export async function completeTask(taskId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/patient/complete-task`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ task_id: taskId, note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function blockTask(taskId: string, reason: string) {
  const res = await fetch(`${BASE_URL}/api/patient/block-task`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ task_id: taskId, reason }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ── Chat APIs ────────────────────────────────────────────────────────────────

export async function sendChatMessage(message: string, visitId: string) {
  const headers = await authHeaders();
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message, visit_id: visitId }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ role: string; content: string; isEmergency: boolean }>;
}

export async function getChatHistory(visitId: string) {
  const res = await fetch(`${BASE_URL}/api/chat/history?visit_id=${visitId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ messages: ChatHistoryMessage[] }>;
}

// ── Doctor APIs ──────────────────────────────────────────────────────────────

export async function getDoctorDashboard() {
  const res = await fetch(`${BASE_URL}/api/doctor/dashboard`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as RawDoctorDashboardResponse;
  const patients = data.patients.map(mapDoctorPatientRecord);
  const patientNames = new Map(patients.map((patient) => [patient.id, patient.name]));
  return {
    kpis: data.kpis,
    patients,
    escalations: data.escalations.map((escalation) =>
      mapEscalationRecord(escalation, patientNames.get(escalation.patient_id) ?? 'Unknown Patient')
    ),
  } satisfies DoctorDashboardResponse;
}

export async function getPendingDrafts() {
  const res = await fetch(`${BASE_URL}/api/pending-drafts`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as { drafts: RawPendingDraft[] };
  return {
    drafts: data.drafts.map((draft) => ({
      ...draft,
      tasks: draft.tasks.map(mapTaskRecord),
    })),
  } satisfies { drafts: PendingDraft[] };
}

export async function approvePlan(
  visitId: string,
  approvedTaskIds: string[],
  rejectedTaskIds: string[],
  edits: Record<string, object>
) {
  const res = await fetch(`${BASE_URL}/api/approve-plan`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({
      visit_id: visitId,
      approved_task_ids: approvedTaskIds,
      rejected_task_ids: rejectedTaskIds,
      edits,
    }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getPatientDetail(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as {
    patient: DoctorPatientRecord;
    tasks: RawTaskRecord[];
    visits: Visit[];
    escalations: DoctorEscalationRecord[];
  };
  return {
    patient: data.patient,
    tasks: data.tasks.map((task) => ({
      ...mapTaskRecord(task),
      created_at: task.created_at ?? undefined,
      completed_at: task.completed_at ?? undefined,
    })),
    visits: data.visits,
    escalations: data.escalations,
  } satisfies DoctorPatientDetailResponse;
}

export async function generatePreVisitSummary(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/pre-visit-summary`, {
    method: 'POST',
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<PreVisitSummary>;
}

export async function getPatientChatHistory(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/chat`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ messages: ChatHistoryMessage[] }>;
}

export async function getPatientDocuments(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/documents`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ documents: DocumentRecord[] }>;
}

export async function acknowledgeEscalation(escalationId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/acknowledge-escalation`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ escalation_id: escalationId, note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function uploadRecording(audioFile: File, patientId: string) {
  const token = await getAuthToken();
  const formData = new FormData();
  formData.append('audio', audioFile);
  formData.append('patient_id', patientId);

  const res = await fetch(`${BASE_URL}/api/transcribe`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: formData,
    // Note: Do NOT set Content-Type here — browser sets it with boundary for multipart
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{
    visit_id: string;
    task_count: number;
    confidence: number;
    transcript_length: number;
    summary: string;
  }>;
}

// ── Document APIs ─────────────────────────────────────────────────────────────

export interface DocumentRecord {
  id: string;
  patient_id: string;
  name: string;
  type: string;
  storage_path?: string;
  ai_summary?: string;
  linked_task_id?: string;
  status: 'processing' | 'complete' | 'linked';
  shared_at?: string;
  review_status?: 'private' | 'shared' | 'reviewed';
  reviewed_by?: string;
  review_note?: string;
  uploaded_at: string;
}

export interface TemplateTaskRecord {
  id?: string;
  title: string;
  description?: string;
  category: Task['category'];
  priority: Task['priority'];
  dueWindow: string;
}

export interface TemplatePackRecord {
  id: string;
  name: string;
  specialty: string;
  description?: string;
  taskCount: number;
  tasks: TemplateTaskRecord[];
}

export interface MeResponse {
  role: 'patient' | 'doctor' | null;
  profile: {
    id: string;
    name: string;
    specialty?: string;
    avatar_url?: string;
    phone?: string;
    created_at?: string;
  } | null;
}

export interface VitalsSummary {
  status: string;
  source: string;
  latest: Array<{
    vital: string;
    label: string;
    value: string | number;
    unit: string;
    status: string;
    measuredAt: string;
  }>;
  note?: string;
}

export async function getDocuments() {
  const res = await fetch(`${BASE_URL}/api/patient/documents`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ documents: DocumentRecord[] }>;
}

export async function uploadDocument(file: File, type: string) {
  const token = await getAuthToken();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('type', type);

  const res = await fetch(`${BASE_URL}/api/patient/upload-document`, {
    method: 'POST',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: formData,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ document: DocumentRecord }>;
}

export async function getMe() {
  const res = await fetch(`${BASE_URL}/api/me`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<MeResponse>;
}

export async function updateMe(payload: Record<string, unknown>) {
  const res = await fetch(`${BASE_URL}/api/me`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ profile: MeResponse['profile'] }>;
}

export async function getTemplates() {
  const res = await fetch(`${BASE_URL}/api/doctor/templates`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ templates: TemplatePackRecord[]; source: 'database' | 'fallback' }>;
}

export async function createTemplate(payload: {
  name: string;
  specialty: string;
  description?: string;
  tasks: TemplateTaskRecord[];
}) {
  const res = await fetch(`${BASE_URL}/api/doctor/templates`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ template: TemplatePackRecord }>;
}

export async function getDoctorVisit(visitId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/visits/${visitId}`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ visit: Record<string, unknown> }>;
}

export async function addDraftTask(visitId: string, payload: Partial<Task> & { title: string }) {
  const res = await fetch(`${BASE_URL}/api/doctor/visits/${visitId}/tasks`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as { task: RawTaskRecord };
  return mapTaskRecord(data.task);
}

export async function updateDraftTask(taskId: string, payload: Partial<Task>) {
  const res = await fetch(`${BASE_URL}/api/doctor/tasks/${taskId}`, {
    method: 'PATCH',
    headers: await authHeaders(),
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as { task: RawTaskRecord };
  return mapTaskRecord(data.task);
}

export async function applyTemplateToDraft(visitId: string, templateId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/visits/${visitId}/apply-template`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ template_id: templateId }),
  });
  if (!res.ok) throw new Error(await res.text());
  const data = await res.json() as { tasks: RawTaskRecord[]; count: number };
  return { tasks: data.tasks.map(mapTaskRecord), count: data.count };
}

export async function getDocumentDownloadUrl(documentId: string) {
  const res = await fetch(`${BASE_URL}/api/patient/documents/${documentId}/download-url`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ url: string; expiresIn: number }>;
}

export async function shareDocument(documentId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/patient/documents/${documentId}/share`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ success: boolean }>;
}

export async function reviewDocument(documentId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/documents/${documentId}/review`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ success: boolean }>;
}

export async function resolveEscalation(escalationId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/escalations/${escalationId}/resolve`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ success: boolean; status: string }>;
}

export async function dismissEscalation(escalationId: string, note?: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/escalations/${escalationId}/dismiss`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify({ note }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ success: boolean; status: string }>;
}

export async function getPatientVitalsSummary() {
  const res = await fetch(`${BASE_URL}/api/patient/vitals-summary`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ summary: VitalsSummary }>;
}

export async function getDoctorPatientVitalsSummary(patientId: string) {
  const res = await fetch(`${BASE_URL}/api/doctor/patients/${patientId}/vitals-summary`, {
    headers: await authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json() as Promise<{ summary: VitalsSummary }>;
}
