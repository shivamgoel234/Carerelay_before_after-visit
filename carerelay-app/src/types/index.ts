export type Priority = 'P0' | 'P1' | 'P2' | 'P3';
export type Category = 'medication' | 'lab_test' | 'appointment' | 'monitoring' | 'lifestyle_diet' | 'lifestyle_exercise' | 'warning_sign' | 'referral' | 'documentation' | 'education';
export type TaskStatus = 'pending' | 'completed' | 'overdue' | 'blocked';

export interface Task {
  id: string;
  title: string;
  description: string;
  category: Category;
  priority: Priority;
  status: TaskStatus;
  dueDate: string;
  dueWindow?: string;
  recurring?: boolean;
  recurringFrequency?: 'daily' | 'weekly' | 'monthly';
  whyItMatters: string;
  howTo: string[];
  doctorNote?: string;
  sourceQuote?: string;
  sourceTimestamp?: string;
  completedAt?: string;
  blockedReason?: string;
  confidence?: number;
  aiExtracted?: boolean;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  dob: string;
  conditions: string[];
  medications: string[];
  risk: 'low' | 'medium' | 'high';
  lastVisit: string;
  lastActivity: string;
  assignedSince: string;
  avatar: string;
  phone?: string;
}

export interface Visit {
  id: string;
  date: string;
  doctor: string;
  specialty: string;
  specialty_label?: string;
  duration: string;
  audioUrl?: string;
  hasRecording?: boolean;
  transcript?: string;
  conversation?: { speaker: string; content: string }[];
  summaryHighlights?: string[];
  nextSteps?: { id: string; title: string; dueDate: string; priority: Priority }[];
  summary: string;
  diagnoses: { term: string; explanation: string; isNew: boolean }[];
  medications: { name: string; dose: string; frequency: string; isNew: boolean; note: string }[];
  tests: { name: string; dueWindow: string; explanation: string }[];
  tasks: Task[];
}

export interface Escalation {
  id: string;
  patientId: string;
  patientName: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  message: string;
  time: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
}

export interface PreVisitSummary {
  chiefComplaint: string;
  complianceSummary: string;
  overdueAlerts: string[];
  recentEscalations: string[];
  suggestedAgendaItems: string[];
  medicationReview: string;
  keyMetrics: {
    compliance: number;
    completedTasks: number;
    overdueTasks: number;
    totalEscalations: number;
  };
}
