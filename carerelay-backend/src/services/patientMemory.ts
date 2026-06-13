import { supabase } from '../lib/supabase';

export type SaathiPatientMemory = {
  patient: {
    id: string;
    name: string;
    age?: number;
    conditions: string[];
    medications: string[];
    doctorId?: string;
    doctorName: string;
    doctorSpecialty?: string;
  };
  visits: Array<{
    id: string;
    date: string;
    specialty?: string;
    summary: string;
    transcriptExcerpt: string;
    diagnoses: Array<{ term?: string; explanation?: string; isNew?: boolean }>;
    medicationsChanged: Array<{ name?: string; dose?: string; frequency?: string; note?: string }>;
    testsOrdered: Array<{ name?: string; dueWindow?: string; explanation?: string }>;
  }>;
  tasks: Array<{
    id: string;
    title: string;
    description?: string;
    category: string;
    priority: string;
    status: string;
    dueDate?: string;
    dueWindow?: string;
    whyItMatters?: string;
    howTo?: string[];
    sourceQuote?: string;
  }>;
  documents: Array<{
    id: string;
    name: string;
    type?: string;
    status?: string;
    aiSummary?: string;
    uploadedAt?: string;
  }>;
  recentMessages: Array<{ role: string; content: string; createdAt?: string }>;
  vitalsSummary?: {
    status?: string;
    source?: string;
    latest: Array<{ label: string; value: string | number; unit?: string; status?: string; measuredAt?: string }>;
    note?: string;
  };
};

export async function buildPatientMemoryContext(userId: string): Promise<SaathiPatientMemory | null> {
  const { data: patient, error: patientError } = await supabase
    .from('patients')
    .select('id, name, age, conditions, medications, doctor_id, doctors(id, name, specialty)')
    .eq('user_id', userId)
    .single();

  if (patientError || !patient) return null;

  const patientId = patient.id;
  const doctor = (patient as any).doctors;

  const [visitsRes, tasksRes, docsRes, messagesRes] = await Promise.all([
    supabase
      .from('visits')
      .select('id, date, specialty, summary, transcript, diagnoses, medications_changed, tests_ordered, status')
      .eq('patient_id', patientId)
      .in('status', ['approved', 'sent'])
      .order('date', { ascending: false })
      .limit(5),
    supabase
      .from('tasks')
      .select('id, title, description, category, priority, status, due_date, due_window, why_it_matters, how_to, source_quote, created_at')
      .eq('patient_id', patientId)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(30),
    supabase
      .from('documents')
      .select('id, name, type, status, ai_summary, uploaded_at')
      .eq('patient_id', patientId)
      .order('uploaded_at', { ascending: false })
      .limit(8),
    supabase
      .from('chat_messages')
      .select('role, content, created_at')
      .eq('patient_id', patientId)
      .order('created_at', { ascending: false })
      .limit(8),
  ]);

  return {
    patient: {
      id: patient.id,
      name: patient.name,
      age: patient.age,
      conditions: patient.conditions ?? [],
      medications: patient.medications ?? [],
      doctorId: patient.doctor_id,
      doctorName: doctor?.name ?? 'your doctor',
      doctorSpecialty: doctor?.specialty,
    },
    visits: (visitsRes.data ?? []).map((visit: any) => ({
      id: visit.id,
      date: visit.date,
      specialty: visit.specialty,
      summary: visit.summary ?? '',
      transcriptExcerpt: compactText(visit.transcript ?? '', 1800),
      diagnoses: visit.diagnoses ?? [],
      medicationsChanged: visit.medications_changed ?? [],
      testsOrdered: visit.tests_ordered ?? [],
    })),
    tasks: (tasksRes.data ?? []).map((task: any) => ({
      id: task.id,
      title: task.title,
      description: task.description ?? undefined,
      category: task.category,
      priority: task.priority,
      status: task.status,
      dueDate: task.due_date ?? undefined,
      dueWindow: task.due_window ?? undefined,
      whyItMatters: task.why_it_matters ?? undefined,
      howTo: task.how_to ?? undefined,
      sourceQuote: task.source_quote ?? undefined,
    })),
    documents: (docsRes.data ?? []).map((doc: any) => ({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      status: doc.status,
      aiSummary: doc.ai_summary ?? undefined,
      uploadedAt: doc.uploaded_at,
    })),
    recentMessages: (messagesRes.data ?? []).reverse().map((message: any) => ({
      role: message.role,
      content: compactText(message.content ?? '', 600),
      createdAt: message.created_at,
    })),
  };
}

export function serializePatientMemory(memory: SaathiPatientMemory): string {
  const latestVisit = memory.visits[0];
  return [
    `PATIENT: ${memory.patient.name}, age ${memory.patient.age ?? 'unknown'}`,
    `DOCTOR: ${memory.patient.doctorName}${memory.patient.doctorSpecialty ? ` (${memory.patient.doctorSpecialty})` : ''}`,
    `CONDITIONS: ${memory.patient.conditions.join(', ') || 'None recorded'}`,
    `CURRENT MEDICATIONS: ${memory.patient.medications.join(', ') || 'None recorded'}`,
    '',
    'RECENT VISITS:',
    ...memory.visits.map((visit, index) => [
      `${index + 1}. ${formatDate(visit.date)} ${visit.specialty ?? ''}`,
      `Summary: ${visit.summary || 'No summary saved'}`,
      `Transcript excerpt: ${visit.transcriptExcerpt || 'No transcript excerpt saved'}`,
      `Diagnoses: ${visit.diagnoses.map((item) => item.term).filter(Boolean).join(', ') || 'None saved'}`,
      `Medication changes: ${visit.medicationsChanged.map((item) => `${item.name ?? 'Medication'} ${item.dose ?? ''} ${item.frequency ?? ''}`.trim()).filter(Boolean).join('; ') || 'None saved'}`,
      `Tests: ${visit.testsOrdered.map((item) => item.name).filter(Boolean).join(', ') || 'None saved'}`,
    ].join('\n')),
    '',
    'ACTIVE / RECENT TASKS:',
    ...memory.tasks.map((task) => `- [${task.status}] [${task.priority}] ${task.title}. Due: ${task.dueDate ?? task.dueWindow ?? 'TBD'}. ${task.description ?? ''}`),
    '',
    'DOCUMENTS:',
    ...memory.documents.map((doc) => `- ${doc.name} (${doc.type ?? 'Document'}, ${doc.status ?? 'unknown'}): ${doc.aiSummary ?? 'No AI summary saved'}`),
    '',
    'RECENT CHAT:',
    ...memory.recentMessages.map((message) => `- ${message.role}: ${message.content}`),
    '',
    `LATEST VISIT ID: ${latestVisit?.id ?? 'none'}`,
  ].join('\n');
}

function compactText(value: string, maxChars: number): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trim()}...`;
}

function formatDate(value?: string) {
  if (!value) return 'Unknown date';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}
