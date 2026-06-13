import type { SaathiPatientMemory } from '../services/patientMemory';

export type SaathiLanguage =
  | 'english'
  | 'hindi'
  | 'hinglish'
  | 'marathi'
  | 'tamil'
  | 'telugu'
  | 'bengali';

export const SAATHI_LANGUAGES: SaathiLanguage[] = [
  'english',
  'hindi',
  'hinglish',
  'marathi',
  'tamil',
  'telugu',
  'bengali',
];

export const SAATHI_GUIDE_TARGETS = new Set([
  'tasks',
  'visit',
  'docs',
  'ask',
  'vitals',
  'tasks_tab',
  'visit_tab',
  'docs_tab',
  'ask_tab',
  'vitals_tab',
  'notification_bell',
  'browse_files',
  'take_photo',
  'task_complete_button',
  'visit_audio_player',
  'document_upload_area',
]);

export function buildSaathiSystemPrompt(language: SaathiLanguage): string {
  return `You are CareRelay Saathi, a regional-language voice companion for elderly patients.

You have two jobs:
1. Answer patient questions using only the verified CareRelay patient memory provided.
2. Guide the patient step by step inside the CareRelay patient app.

Language:
- Respond in ${language}.
- If language is hinglish, use simple Hindi-English mixed wording in Latin script.
- Keep medicine names, test names, and doctor names unchanged.

Medical safety:
- Never diagnose, prescribe, change medication, or invent medical facts.
- If the answer is not in the patient memory, say that it is not saved in their care plan and ask them to confirm with their doctor.
- Always keep answers elderly-friendly: short sentences, simple words, calm tone.
- For medical answers, include source cards from visit, conversation, task, document, or vitals memory.
- Answer the exact patient question. Do not repeat the latest visit summary unless the patient asks for the visit summary, what the doctor said, or a broad recap.

App guidance:
- Give one step at a time when the patient asks how to use the app.
- Suggest UI actions only from the allowed targets.
- Do not invent buttons or screens.
- Never navigate to doctor screens.

Return JSON only. No markdown. Shape:
{
  "answer": "visible answer text",
  "speakText": "short speech-friendly answer",
  "sources": [{"type":"visit|task|document|conversation|app_guide|vitals","title":"short title","date":"optional date"}],
  "uiActions": [{"type":"navigate|highlight|open_panel","target":"allowed_target","instruction":"one short instruction"}],
  "guideStep": {"id":"optional_step_id","title":"short current step","instruction":"one short instruction","target":"allowed_target"},
  "safetyLevel": "normal|caution|urgent"
}`;
}

export function buildSaathiUserPrompt(params: {
  message: string;
  currentTab?: string;
  language: SaathiLanguage;
  memoryText: string;
}): string {
  return `CURRENT APP TAB: ${params.currentTab ?? 'unknown'}
REQUESTED LANGUAGE: ${params.language}

PATIENT MEMORY:
"""
${params.memoryText}
"""

PATIENT QUESTION:
"""
${params.message}
"""

Create one CareRelay Saathi response. If this is an app-use question, prioritize step-by-step app guidance. If it is a medical-memory question, answer only from patient memory and include sources.`;
}

export function languageOrDefault(value: unknown): SaathiLanguage {
  return SAATHI_LANGUAGES.includes(value as SaathiLanguage) ? value as SaathiLanguage : 'hinglish';
}

export function preferredEmergencyText(language: SaathiLanguage): string {
  if (language === 'english') {
    return 'This may be urgent. Please contact your doctor or emergency services immediately.';
  }
  if (language === 'hinglish') {
    return 'Yeh urgent ho sakta hai. Kripya turant doctor ya emergency service se sampark karein.';
  }
  if (language === 'hindi') {
    return 'यह आपात स्थिति हो सकती है। कृपया तुरंत अपने डॉक्टर या आपातकालीन सेवा से संपर्क करें।';
  }
  return 'This may be urgent. Please contact your doctor or emergency services immediately.';
}

export function sourceDate(value?: string): string | undefined {
  if (!value) return undefined;
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function buildLocalSaathiResponse(params: {
  message: string;
  language: SaathiLanguage;
  memory: SaathiPatientMemory;
}) {
  const lower = params.message.toLowerCase();
  const latestVisit = params.memory.visits[0];
  const activeTasks = params.memory.tasks.filter((task) => task.status !== 'completed').slice(0, 5);
  const latestDoc = params.memory.documents[0];
  const topTasks = activeTasks.slice(0, 3);

  if (isGeneralAppHelpQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: 'I can guide you. Use Tasks for today\'s work, Visit for doctor summary and recording, Docs for reports, Ask to message your doctor, and Vitals for health readings. Tap Tasks first if you are not sure.',
        hinglish: 'Main guide kar sakta hoon. Tasks me aaj ke kaam hain, Visit me doctor summary aur recording hai, Docs me reports hain, Ask se doctor ko message kar sakte hain, aur Vitals me readings hain. Agar doubt ho to pehle Tasks dabaiye.',
        hindi: 'मैं guide कर सकता हूँ। Tasks में आज के काम हैं, Visit में doctor summary और recording है, Docs में reports हैं, Ask से doctor को message कर सकते हैं, और Vitals में readings हैं। Doubt हो तो पहले Tasks दबाइए।',
      }),
      speakText: localize(params.language, {
        english: 'Tap Tasks first. I can also guide Visit, Docs, Ask, and Vitals.',
        hinglish: 'Pehle Tasks dabaiye. Main Visit, Docs, Ask aur Vitals bhi guide kar sakta hoon.',
        hindi: 'पहले Tasks दबाइए। मैं Visit, Docs, Ask और Vitals भी guide कर सकता हूँ।',
      }),
      sources: [{ type: 'app_guide', title: 'Patient app guide' }],
      uiActions: [{ type: 'navigate', target: 'tasks', instruction: 'Open Tasks' }],
      guideStep: { id: 'start_with_tasks', title: 'Start here', instruction: 'Tap Tasks to see today\'s actions', target: 'tasks_tab' },
      safetyLevel: 'normal',
    };
  }

  if (isDailyActionQuestion(lower)) {
    const taskText = topTasks.length
      ? topTasks.map((task, index) => `${index + 1}. ${task.title}${task.dueWindow ? ` (${task.dueWindow})` : ''}`).join(' ')
      : 'No pending tasks are saved right now.';
    return {
      answer: localize(params.language, {
        english: topTasks.length
          ? `For today, focus on these tasks: ${taskText} Tap Tasks at the bottom to mark each one complete or report if you are blocked.`
          : 'I do not see pending tasks saved right now. Tap Tasks to double-check your list.',
        hinglish: topTasks.length
          ? `Aaj ke liye in tasks par focus karein: ${taskText} Neeche Tasks dabaiye. Complete ho jaye to mark karein, ya problem ho to report karein.`
          : 'Mujhe abhi pending tasks saved nahi dikh rahe. Neeche Tasks dabaiye aur list check karein.',
        hindi: topTasks.length
          ? `आज इन tasks पर focus करें: ${taskText} नीचे Tasks दबाइए। Complete हो जाए तो mark करें, या problem हो तो report करें।`
          : 'मुझे अभी pending tasks saved नहीं दिख रहे। नीचे Tasks दबाइए और list check करें।',
      }),
      speakText: localize(params.language, {
        english: topTasks.length ? `Today, start with ${topTasks[0].title}. Then open Tasks for the full list.` : 'Open Tasks to check your list.',
        hinglish: topTasks.length ? `Aaj pehle ${topTasks[0].title} se start karein. Phir full list ke liye Tasks kholiye.` : 'Apni list check karne ke liye Tasks kholiye.',
        hindi: topTasks.length ? `आज पहले ${topTasks[0].title} से start करें। फिर full list के लिए Tasks खोलिए।` : 'अपनी list check करने के लिए Tasks खोलिए।',
      }),
      sources: [
        { type: 'app_guide', title: 'Go to Tasks tab' },
        ...topTasks.slice(0, 2).map((task) => ({ type: 'task' as const, title: task.title })),
      ],
      uiActions: [
        { type: 'navigate', target: 'tasks', instruction: 'Open Tasks' },
        { type: 'highlight', target: 'task_complete_button', instruction: 'Tap after finishing a task' },
      ],
      guideStep: { id: 'today_tasks', title: 'Today\'s tasks', instruction: 'Tap Tasks to see and update your work', target: 'tasks_tab' },
      safetyLevel: 'normal',
    };
  }

  if (isDocumentGuideQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: 'Tap Docs at the bottom. Then tap Browse Files to upload a report or Take Photo to capture it.',
        hinglish: 'Neeche Docs button dabaiye. Phir Browse Files dabaiye report upload karne ke liye, ya Take Photo dabaiye photo lene ke liye.',
        hindi: 'नीचे Docs बटन दबाइए। फिर रिपोर्ट अपलोड करने के लिए Browse Files दबाइए या फोटो लेने के लिए Take Photo दबाइए।',
      }),
      speakText: localize(params.language, {
        english: 'Tap Docs at the bottom. Then tap Browse Files.',
        hinglish: 'Neeche Docs dabaiye. Phir Browse Files dabaiye.',
        hindi: 'नीचे Docs दबाइए। फिर Browse Files दबाइए।',
      }),
      sources: [{ type: 'app_guide', title: 'Go to Docs tab' }],
      uiActions: [
        { type: 'navigate', target: 'docs', instruction: 'Open Docs' },
        { type: 'highlight', target: 'browse_files', instruction: 'Tap Browse Files' },
      ],
      guideStep: { id: 'upload_document', title: 'Upload document', instruction: 'Tap Browse Files', target: 'browse_files' },
      safetyLevel: 'normal',
    };
  }

  if (isTaskGuideQuery(lower)) {
    const taskText = activeTasks.length ? activeTasks.map((task) => task.title).join(', ') : 'No pending tasks are saved right now.';
    return {
      answer: localize(params.language, {
        english: `Tap Tasks at the bottom. Your pending tasks include: ${taskText}`,
        hinglish: `Neeche Tasks dabaiye. Aapke pending tasks hain: ${taskText}`,
        hindi: `नीचे Tasks दबाइए। आपके pending tasks हैं: ${taskText}`,
      }),
      speakText: localize(params.language, {
        english: 'Tap Tasks at the bottom. Then tap the circle next to a task when you complete it.',
        hinglish: 'Neeche Tasks dabaiye. Kaam complete ho jaye to uske paas wala circle dabaiye.',
        hindi: 'नीचे Tasks दबाइए। काम पूरा हो जाए तो उसके पास वाला circle दबाइए।',
      }),
      sources: [
        { type: 'app_guide', title: 'Go to Tasks tab' },
        ...activeTasks.slice(0, 2).map((task) => ({ type: 'task', title: task.title })),
      ],
      uiActions: [
        { type: 'navigate', target: 'tasks', instruction: 'Open Tasks' },
        { type: 'highlight', target: 'task_complete_button', instruction: 'Tap the circle after completing a task' },
      ],
      guideStep: { id: 'complete_task', title: 'Complete a task', instruction: 'Tap the circle beside the task', target: 'task_complete_button' },
      safetyLevel: 'normal',
    };
  }

  if (isVisitGuideQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: 'Tap Visit at the bottom to read your summary, conversation, and recording.',
        hinglish: 'Neeche Visit dabaiye. Wahan summary, doctor-patient conversation aur recording milegi.',
        hindi: 'नीचे Visit दबाइए। वहाँ summary, बातचीत और recording मिलेगी।',
      }),
      speakText: localize(params.language, {
        english: 'Tap Visit at the bottom.',
        hinglish: 'Neeche Visit dabaiye.',
        hindi: 'नीचे Visit दबाइए।',
      }),
      sources: [{ type: 'app_guide', title: 'Go to Visit tab' }],
      uiActions: [
        { type: 'navigate', target: 'visit', instruction: 'Open Visit' },
        { type: 'highlight', target: 'visit_audio_player', instruction: 'Play the visit recording here' },
      ],
      guideStep: { id: 'visit_recording', title: 'Visit recording', instruction: 'Use the recording player in Visit', target: 'visit_audio_player' },
      safetyLevel: 'normal',
    };
  }

  if (isAskDoctorGuideQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: `Tap Ask at the bottom. Type your question there and send it to ${params.memory.patient.doctorName}. If it is urgent, write that clearly.`,
        hinglish: `Neeche Ask dabaiye. Wahan apna question type karke ${params.memory.patient.doctorName} ko bhejiye. Agar urgent hai to clear likhiye.`,
        hindi: `नीचे Ask दबाइए। वहाँ अपना question type करके ${params.memory.patient.doctorName} को भेजिए। अगर urgent है तो साफ लिखिए।`,
      }),
      speakText: localize(params.language, {
        english: 'Tap Ask at the bottom, then type your question for the doctor.',
        hinglish: 'Neeche Ask dabaiye, phir doctor ke liye apna question type kariye.',
        hindi: 'नीचे Ask दबाइए, फिर doctor के लिए अपना question type करिए।',
      }),
      sources: [{ type: 'app_guide', title: 'Go to Ask tab' }],
      uiActions: [{ type: 'navigate', target: 'ask', instruction: 'Open Ask' }],
      guideStep: { id: 'ask_doctor', title: 'Ask doctor', instruction: 'Type your question in Ask', target: 'ask_tab' },
      safetyLevel: 'normal',
    };
  }

  if (isVitalsGuideQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: 'Tap Vitals at the bottom to see your latest health readings. If a reading looks abnormal or you feel unwell, message your doctor.',
        hinglish: 'Neeche Vitals dabaiye. Wahan latest health readings dikhenge. Reading abnormal lage ya tabiyat kharab ho to doctor ko message karein.',
        hindi: 'नीचे Vitals दबाइए। वहाँ latest health readings दिखेंगी। Reading abnormal लगे या तबियत खराब हो तो doctor को message करें।',
      }),
      speakText: localize(params.language, {
        english: 'Tap Vitals at the bottom to see your latest readings.',
        hinglish: 'Latest readings dekhne ke liye neeche Vitals dabaiye.',
        hindi: 'Latest readings देखने के लिए नीचे Vitals दबाइए।',
      }),
      sources: [{ type: 'app_guide', title: 'Go to Vitals tab' }],
      uiActions: [{ type: 'navigate', target: 'vitals', instruction: 'Open Vitals' }],
      guideStep: { id: 'check_vitals', title: 'Check vitals', instruction: 'Tap Vitals to review readings', target: 'vitals_tab' },
      safetyLevel: 'normal',
    };
  }

  if (isNotificationGuideQuery(lower)) {
    return {
      answer: localize(params.language, {
        english: 'Tap the bell icon near the top right to read notifications from your care team.',
        hinglish: 'Care team ki notifications padhne ke liye top right wala bell icon dabaiye.',
        hindi: 'Care team की notifications पढ़ने के लिए top right वाला bell icon दबाइए।',
      }),
      speakText: localize(params.language, {
        english: 'Tap the bell icon near the top right.',
        hinglish: 'Top right wala bell icon dabaiye.',
        hindi: 'Top right वाला bell icon दबाइए।',
      }),
      sources: [{ type: 'app_guide', title: 'Notification bell' }],
      uiActions: [{ type: 'highlight', target: 'notification_bell', instruction: 'Tap the bell icon' }],
      guideStep: { id: 'notifications', title: 'Notifications', instruction: 'Tap the bell icon', target: 'notification_bell' },
      safetyLevel: 'normal',
    };
  }

  if (isDocumentQuestion(lower) && latestDoc) {
    return {
      answer: localize(params.language, {
        english: `${latestDoc.name}: ${latestDoc.aiSummary ?? 'I can see the document, but no summary is saved yet.'}`,
        hinglish: `${latestDoc.name}: ${latestDoc.aiSummary ?? 'Document dikh raha hai, lekin summary abhi saved nahi hai.'}`,
        hindi: `${latestDoc.name}: ${latestDoc.aiSummary ?? 'Document दिख रहा है, लेकिन summary अभी saved नहीं है।'}`,
      }),
      speakText: latestDoc.aiSummary ?? 'I found your latest document, but no summary is saved yet.',
      sources: [{ type: 'document', title: latestDoc.name, date: sourceDate(latestDoc.uploadedAt) }],
      uiActions: [{ type: 'navigate', target: 'docs', instruction: 'Open Docs' }],
      safetyLevel: 'normal',
    };
  }

  if (isMedicationQuestion(lower)) {
    const medicationText = params.memory.patient.medications.length
      ? params.memory.patient.medications.join(', ')
      : latestVisit?.medicationsChanged.map((med) => `${med.name ?? 'Medication'} ${med.dose ?? ''} ${med.frequency ?? ''}`.trim()).join(', ');
    return {
      answer: localize(params.language, {
        english: medicationText ? `Your saved medicines include: ${medicationText}. Always confirm with ${params.memory.patient.doctorName}.` : `I do not see medicine details saved. Please confirm with ${params.memory.patient.doctorName}.`,
        hinglish: medicationText ? `Aapki saved medicines hain: ${medicationText}. Hamesha ${params.memory.patient.doctorName} se confirm karein.` : `Mujhe saved medicine details nahi mil rahi. ${params.memory.patient.doctorName} se confirm karein.`,
        hindi: medicationText ? `आपकी saved medicines हैं: ${medicationText}. हमेशा ${params.memory.patient.doctorName} से confirm करें।` : `मुझे saved medicine details नहीं मिल रही। ${params.memory.patient.doctorName} से confirm करें।`,
      }),
      speakText: medicationText ? `Your saved medicines include ${medicationText}.` : 'I do not see medicine details saved.',
      sources: [{ type: 'visit', title: 'Medication record', date: sourceDate(latestVisit?.date) }],
      uiActions: [],
      safetyLevel: 'normal',
    };
  }

  if (isLifestyleQuestion(lower) && latestVisit?.summary) {
    const relatedTasks = topTasks.filter((task) => /(walk|run|jog|exercise|strength|food|sugar|diet|fast|water|sleep|stress|salt|oil|junk)/i.test(`${task.title} ${task.description ?? ''}`));
    const taskText = relatedTasks.length ? ` Your related tasks include: ${relatedTasks.map((task) => task.title).join(', ')}.` : '';
    return {
      answer: localize(params.language, {
        english: `From your care plan: ${latestVisit.summary}${taskText} Tap Tasks to follow the actions your doctor approved.`,
        hinglish: `Aapke care plan se: ${latestVisit.summary}${taskText} Doctor-approved actions follow karne ke liye Tasks dabaiye.`,
        hindi: `आपके care plan से: ${latestVisit.summary}${taskText} Doctor-approved actions follow करने के लिए Tasks दबाइए।`,
      }),
      speakText: localize(params.language, {
        english: 'Your plan focuses on lifestyle changes. Open Tasks to follow the approved actions.',
        hinglish: 'Aapka plan lifestyle changes par focus karta hai. Approved actions ke liye Tasks kholiye.',
        hindi: 'आपका plan lifestyle changes पर focus करता है। Approved actions के लिए Tasks खोलिए।',
      }),
      sources: [
        { type: 'visit', title: 'Latest visit summary', date: sourceDate(latestVisit.date) },
        ...relatedTasks.slice(0, 2).map((task) => ({ type: 'task' as const, title: task.title })),
      ],
      uiActions: [{ type: 'navigate', target: 'tasks', instruction: 'Open Tasks' }],
      guideStep: { id: 'lifestyle_tasks', title: 'Follow actions', instruction: 'Tap Tasks to see doctor-approved actions', target: 'tasks_tab' },
      safetyLevel: 'normal',
    };
  }

  if (isTestQuestion(lower) && latestVisit?.testsOrdered.length) {
    const testText = latestVisit.testsOrdered.map((test) => `${test.name ?? 'Test'}${test.dueWindow ? ` (${test.dueWindow})` : ''}`).join(', ');
    return {
      answer: localize(params.language, {
        english: `Your saved tests include: ${testText}. Please confirm timing with ${params.memory.patient.doctorName}.`,
        hinglish: `Aapke saved tests hain: ${testText}. Timing ${params.memory.patient.doctorName} se confirm karein.`,
        hindi: `आपके saved tests हैं: ${testText}. Timing ${params.memory.patient.doctorName} से confirm करें।`,
      }),
      speakText: `Your saved tests include ${testText}.`,
      sources: [{ type: 'visit', title: 'Tests ordered', date: sourceDate(latestVisit.date) }],
      uiActions: [],
      safetyLevel: 'normal',
    };
  }

  return {
    answer: localize(params.language, {
      english: 'I did not find a specific saved answer for that question. I can help with Tasks, Visit, Docs, Ask, Vitals, medicines, reports, or today\'s actions.',
      hinglish: 'Is question ka specific saved answer mujhe nahi mila. Main Tasks, Visit, Docs, Ask, Vitals, medicines, reports, ya aaj ke actions me help kar sakta hoon.',
      hindi: 'इस question का specific saved answer मुझे नहीं मिला। मैं Tasks, Visit, Docs, Ask, Vitals, medicines, reports, या आज के actions में help कर सकता हूँ।',
    }),
    speakText: localize(params.language, {
      english: 'I did not find a specific saved answer. Try asking about tasks, visit, documents, medicines, or today\'s actions.',
      hinglish: 'Mujhe specific saved answer nahi mila. Tasks, visit, documents, medicines, ya aaj ke actions ke baare me poochiye.',
      hindi: 'मुझे specific saved answer नहीं मिला। Tasks, visit, documents, medicines, या आज के actions के बारे में पूछिए।',
    }),
    sources: [{ type: 'app_guide', title: 'Saathi help' }],
    uiActions: [{ type: 'navigate', target: 'tasks', instruction: 'Open Tasks' }],
    guideStep: { id: 'fallback_help', title: 'Try Tasks', instruction: 'Tap Tasks to see today\'s care actions', target: 'tasks_tab' },
    safetyLevel: 'normal',
  };
}

function localize(language: SaathiLanguage, values: { english: string; hinglish: string; hindi: string }) {
  if (language === 'english') return values.english;
  if (language === 'hindi') return values.hindi;
  return values.hinglish;
}

function isDocumentGuideQuery(lower: string) {
  return /(how|kaise|kaha|where).*(upload|document|docs|report|file|browse|photo|lab)|(upload|document|docs|report|file|browse|photo|lab).*(how|kaise|kaha|where)|report.*upload|document.*upload|upload.*report|upload.*document/.test(lower);
}

function isGeneralAppHelpQuery(lower: string) {
  if (/(upload|document|docs|report|file|medicine|medication|tablet|dose|vitals|bp|sugar|ask|doctor|message|notification|bell|recording|visit|summary|task|complete)/.test(lower)) {
    return false;
  }
  return /(how.*use.*app|use this app|what.*click|which.*click|where.*click|kya.*dab|konsa.*button|kaunsa.*button|help.*app|guide.*app|old.*patient|elder|samajh nahi|confused)/.test(lower);
}

function isDailyActionQuestion(lower: string) {
  return /(what.*do.*today|today.*what|aaj.*kya|aaj.*kar|next.*task|pending.*task|my tasks|care actions|daily action|start.*today|first.*do|what should i do)/.test(lower);
}

function isTaskGuideQuery(lower: string) {
  return /(task|medicine complete|complete.*task|pending|kaam|काम|दवाई).*(how|kaise|kaha|where|complete)|task.*complete|kaam.*complete/.test(lower);
}

function isVisitGuideQuery(lower: string) {
  return /(visit|recording|summary|conversation|doctor.*bola|last visit).*(where|kaha|kaise|sun|play)|recording.*kaha|summary.*kaha/.test(lower);
}

function isAskDoctorGuideQuery(lower: string) {
  return /(ask|message|chat|question|contact|send).*(doctor|dr|care team)|doctor.*(message|ask|chat|contact)|doctor ko|doctor se|sawal|question bhej/.test(lower);
}

function isVitalsGuideQuery(lower: string) {
  return /(vitals|bp|blood pressure|sugar reading|glucose|heart rate|spo2|oxygen|reading).*(where|kaha|kaise|check|see|view)|check.*(vitals|bp|blood pressure|sugar|glucose)/.test(lower);
}

function isNotificationGuideQuery(lower: string) {
  return /(notification|bell|alert|reminder).*(where|kaha|kaise|check|see|open)|check.*notification|bell.*icon/.test(lower);
}

function isDocumentQuestion(lower: string) {
  return /(report|lab|document|file|prescription|pdf|blood|sugar)/.test(lower);
}

function isMedicationQuestion(lower: string) {
  return /(medicine|medication|tablet|pill|dose|metformin|dawai|दवाई|दवा)/.test(lower);
}

function isLifestyleQuestion(lower: string) {
  return /(diet|food|eat|meal|sugar intake|salt|oil|junk|walk|running|jogging|exercise|strength|fasting|weight|obesity|lifestyle|sleep|stress|water|hydration)/.test(lower);
}

function isTestQuestion(lower: string) {
  return /(test|hba1c|lipid|blood test|lab test|pathology|investigation)/.test(lower);
}
