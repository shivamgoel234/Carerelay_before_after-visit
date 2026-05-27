// Shared TypeScript types used across the backend
// Mirrors the frontend mockData interfaces exactly

export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type Category =
  | 'medication' | 'lab_test' | 'appointment' | 'monitoring'
  | 'lifestyle_diet' | 'lifestyle_exercise' | 'warning_sign'
  | 'referral' | 'documentation' | 'education';
export type TaskStatus = 'pending' | 'completed' | 'overdue' | 'blocked' | 'rejected';
export type TaskReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Task {
  id: string;
  visit_id: string;
  patient_id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: TaskStatus;
  due_date: string;
  due_window?: string;
  recurring: boolean;
  recurring_frequency?: string;
  why_it_matters: string;
  how_to: string[];
  doctor_note?: string;
  source_quote?: string;
  source_timestamp?: string;
  confidence?: number;
  ai_extracted: boolean;
  completed_at?: string;
  blocked_reason?: string;
  created_at: string;
}

export interface Patient {
  id: string;
  user_id: string;
  doctor_id: string;
  name: string;
  age: number;
  dob: string;
  conditions: string[];
  medications: string[];
  risk_level: 'low' | 'medium' | 'high';
  last_visit_id?: string;
  avatar: string;
  created_at: string;
}

export interface Doctor {
  id: string;
  user_id: string;
  name: string;
  specialty: string;
  avatar_url?: string;
  created_at: string;
}

export interface Visit {
  id: string;
  patient_id: string;
  doctor_id: string;
  date: string;
  duration_seconds?: number;
  audio_url?: string;
  transcript?: string;
  summary?: string;
  specialty: string;
  status: 'processing' | 'draft' | 'approved' | 'sent';
  diagnoses?: Array<{ term: string; explanation: string; isNew: boolean }>;
  medications_changed?: Array<{ name: string; dose: string; frequency: string; isNew: boolean; note: string }>;
  tests_ordered?: Array<{ name: string; dueWindow: string; explanation: string }>;
  created_at: string;
}

export interface Escalation {
  id: string;
  patient_id: string;
  doctor_id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  message: string;
  triggered_by: 'chat' | 'task_overdue' | 'safety_tripwire';
  chat_message_id?: string;
  acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: string;
  created_at: string;
}

export interface Document {
  id: string;
  patient_id: string;
  name: string;
  type: string;
  storage_path: string;
  ai_summary?: string;
  linked_task_id?: string;
  status: 'processing' | 'complete' | 'linked';
  uploaded_at: string;
}

// AI pipeline output types
export interface ExtractedTask {
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  dueDate: string;
  dueWindow: string;
  recurring: boolean;
  recurringFrequency?: string;
  whyItMatters: string;
  howTo: string[];
  doctorNote?: string;
  sourceQuote: string;
  sourceTimestamp: string;
  confidence: number;
  aiExtracted: boolean;
}

export interface ExtractionResult {
  summary: string;
  diagnoses: Array<{ term: string; explanation: string; isNew: boolean }>;
  tasks: ExtractedTask[];
}
