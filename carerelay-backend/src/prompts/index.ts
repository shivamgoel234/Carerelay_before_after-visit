import type { Patient } from '../types';

/**
 * TASK EXTRACTION PROMPT
 * Sent to OpenRouter after Groq Whisper transcribes the consultation audio.
 * Returns strictly typed JSON matching the Task interface in the frontend.
 */
export function buildTaskExtractionPrompt(
  transcript: string,
  patient: Patient
): string {
  return `You are a senior clinical AI assistant. Your job is to extract structured, actionable care plan tasks from a doctor-patient consultation transcript.

PATIENT CONTEXT:
- Name: ${patient.name}
- Age: ${patient.age}
- Known conditions: ${patient.conditions.join(', ')}
- Current medications: ${patient.medications.join(', ')}

CONSULTATION TRANSCRIPT:
"""
${transcript}
"""

INSTRUCTIONS:
1. Extract EVERY action item the doctor mentioned for the patient to do after the visit.
2. Include medications, lab tests, appointments, lifestyle changes, monitoring tasks, warning signs to watch for.
3. Write titles and descriptions in plain English the patient can understand — NOT medical jargon.
4. Set confidence based on how explicitly the doctor stated the task (1.0 = doctor said it clearly, 0.7 = implied).
5. sourceQuote must be the EXACT words from the transcript that triggered this task.
6. For priority: P0 = life-threatening/immediate, P1 = urgent within days, P2 = important within weeks, P3 = routine.

OUTPUT FORMAT — return a JSON object exactly like this:
{
  "summary": "4-6 sentence plain-English summary of the consultation. Include the reason for visit, what the doctor explained, important findings, medication or test decisions, warning signs, and what the patient should focus on next.",
  "diagnoses": [
    {
      "term": "Medical term",
      "explanation": "Plain English explanation for patient",
      "isNew": true
    }
  ],
  "tasks": [
    {
      "title": "Patient-friendly task title (max 60 chars)",
      "description": "Brief description of what to do",
      "category": "medication | lab_test | appointment | monitoring | lifestyle_diet | lifestyle_exercise | warning_sign | referral | documentation | education",
      "priority": "P0 | P1 | P2 | P3",
      "dueDate": "Today | Tomorrow | This week | Within 1 month | Within 3 months | Ongoing",
      "dueWindow": "same as dueDate",
      "recurring": false,
      "recurringFrequency": "daily | weekly | monthly | null",
      "whyItMatters": "Plain English reason this task is important for this patient",
      "howTo": ["Step 1", "Step 2", "Step 3"],
      "doctorNote": "Any personal note the doctor said specifically to this patient, or null",
      "sourceQuote": "Exact quote from transcript",
      "sourceTimestamp": "estimated MM:SS position in transcript",
      "confidence": 0.85,
      "aiExtracted": true
    }
  ]
}

RETURN ONLY THE JSON OBJECT. No markdown. No explanation.`;
}

/**
 * EMERGENCY TRIPWIRE PATTERNS
 * Checked BEFORE sending to the AI provider to catch life-threatening messages instantly.
 */
export const EMERGENCY_PATTERNS = [
  'chest pain', 'chest tightness', 'heart attack', 'can\'t breathe',
  'cannot breathe', 'stroke', 'unconscious', 'severe bleeding',
  'difficulty breathing', 'throat closing', 'anaphylaxis', 'seizure',
  'overdose', 'suicidal', 'want to die',
];

export function isEmergency(message: string): boolean {
  const lower = message.toLowerCase();
  return EMERGENCY_PATTERNS.some(pattern => lower.includes(pattern));
}

/**
 * CHAT PROMPT (RAG)
 * The AI provider gets the patient's full visit context before answering questions.
 */
export function buildChatSystemPrompt(
  patientName: string,
  doctorName: string,
  visitDate: string,
  visitSummary: string,
  tasks: Array<{ title: string; category: string; status: string }>,
  diagnoses: Array<{ term: string; explanation: string }>,
  medications: Array<{ name: string; dose: string; frequency: string }>
): string {
  return `You are a care plan assistant for ${patientName}. You help patients understand their post-visit care plan.

VISIT CONTEXT (${visitDate} with ${doctorName}):
Summary: ${visitSummary}

DIAGNOSES:
${diagnoses.map(d => `- ${d.term ?? 'Diagnosis'}: ${d.explanation ?? 'Discussed during this visit'}`).join('\n')}

MEDICATIONS:
${medications.map(m => `- ${m.name ?? 'Medication'}${m.dose ? ` ${m.dose}` : ''}${m.frequency ? `: ${m.frequency}` : ''}`).join('\n')}

ACTIVE CARE TASKS:
${tasks.map(t => `- [${t.status.toUpperCase()}] ${t.title} (${t.category})`).join('\n')}

RULES:
1. Only answer questions about ${patientName}'s specific care plan above.
2. Always recommend confirming anything medical with ${doctorName}.
3. Be warm, clear, and use simple language — not medical jargon.
4. Never diagnose, prescribe, or give advice outside the above care plan.
5. If asked something outside the care plan, say "That's not in your current care plan. Please ask ${doctorName} directly."
6. Keep responses concise — 2-4 sentences unless patient asks for more detail.

SIGN OFF every response with: "Always confirm with ${doctorName}."`;
}

/**
 * DOCUMENT ANALYSIS PROMPT
 * Used when patient uploads a lab result or prescription PDF/image.
 */
export function buildDocumentAnalysisPrompt(
  documentType: string,
  patientName: string,
  tasks: Array<{ id: string; title: string; category: string }>
): string {
  return `You are a medical document analyzer. Analyze this ${documentType} for patient ${patientName}.

EXISTING CARE TASKS:
${tasks.map((t, i) => `${i + 1}. [${t.id}] ${t.title} (${t.category})`).join('\n')}

OUTPUT FORMAT (JSON only):
{
  "summary": "Plain English summary of the key findings in this document",
  "keyValues": [{"label": "Test name", "value": "Result", "status": "normal | high | low | critical"}],
  "linkedTaskId": "task UUID if this document relates to a task, or null",
  "linkedTaskTitle": "task title or null",
  "flaggedValues": ["Any critically abnormal values that need doctor attention"]
}

RETURN ONLY JSON. No markdown.`;
}

/**
 * PRE-VISIT SUMMARY PROMPT
 * Used to synthesize a concise briefing for the doctor before the next appointment.
 */
export function buildPreVisitSummaryPrompt(
  patient: { name: string; age: number; conditions: string[]; medications: string[] },
  tasks: Array<{ title: string; status: string; priority: string; category: string }>,
  visits: Array<{ date: string; summary: string; specialty: string }>,
  escalations: Array<{ message: string; severity: string; created_at: string }>,
  compliancePercent: number
): string {
  return `You are an expert clinical summarizer. Your job is to create a concise "Pre-Visit Briefing" for a doctor who is about to see ${patient.name}.

PATIENT CONTEXT:
Name: ${patient.name}, Age: ${patient.age}
Conditions: ${patient.conditions.join(', ')}
Medications: ${patient.medications.join(', ')}

COMPLIANCE METRICS:
Current Task Compliance: ${compliancePercent}%
Recent Tasks: ${tasks.map(t => `[${t.status.toUpperCase()}] ${t.title} (${t.priority})`).join(' | ')}

RECENT ESCALATIONS (Safety flags since last visit):
${escalations.length === 0 ? 'None' : escalations.map(e => `[${e.severity.toUpperCase()}] ${e.message} (on ${e.created_at})`).join('\n')}

PAST VISITS:
${visits.map(v => `- ${v.date} (${v.specialty}): ${v.summary}`).join('\n')}

INSTRUCTIONS:
1. Synthesize this data into a highly readable, structured JSON briefing.
2. Focus on what the doctor MUST know right now before walking into the room.
3. Identify overdue P0/P1 tasks and any critical escalations.
4. Suggest 3-5 specific agenda items the doctor should discuss today based on the compliance and escalations.

OUTPUT FORMAT (JSON only):
{
  "chiefComplaint": "Reason for visit or main ongoing issue",
  "complianceSummary": "1-2 sentence summary of how well they are following the plan",
  "overdueAlerts": ["List of overdue important tasks"],
  "recentEscalations": ["Summary of recent safety flags"],
  "suggestedAgendaItems": ["Agenda item 1", "Agenda item 2"],
  "medicationReview": "1 sentence on medication status based on tasks/conditions",
  "keyMetrics": {
    "compliance": ${compliancePercent},
    "completedTasks": ${tasks.filter(t => t.status === 'completed').length},
    "overdueTasks": ${tasks.filter(t => t.status === 'overdue').length},
    "totalEscalations": ${escalations.length}
  }
}

RETURN ONLY JSON. No markdown.`;
}
