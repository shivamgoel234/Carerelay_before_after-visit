import { Router, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requirePatient } from '../middleware/auth';
import { geminiTextJson, hasGeminiKey } from '../lib/gemini';
import { supabase } from '../lib/supabase';
import {
  buildLocalSaathiResponse,
  buildSaathiSystemPrompt,
  buildSaathiUserPrompt,
  languageOrDefault,
  preferredEmergencyText,
  SAATHI_GUIDE_TARGETS,
  type SaathiLanguage,
} from '../prompts/saathi';
import { buildPatientMemoryContext, serializePatientMemory, type SaathiPatientMemory } from '../services/patientMemory';

const router = Router();

type SaathiSource = {
  type: 'visit' | 'task' | 'document' | 'conversation' | 'app_guide' | 'vitals';
  title: string;
  date?: string;
};

type SaathiUiAction = {
  type: 'navigate' | 'highlight' | 'open_panel';
  target: string;
  instruction: string;
};

type SaathiResponse = {
  role: 'assistant' | 'emergency';
  answer: string;
  speakText: string;
  sources: SaathiSource[];
  uiActions: SaathiUiAction[];
  guideStep?: {
    id: string;
    title: string;
    instruction: string;
    target: string;
  };
  safetyLevel: 'normal' | 'caution' | 'urgent';
  provider: 'gemini' | 'fallback' | 'emergency';
};

/**
 * GET /api/patient/saathi/context
 * Returns compact memory metadata for demo/debugging.
 */
router.get('/context', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const memory = await buildPatientMemoryContext(req.userId!);
    if (!memory) {
      res.status(404).json({ error: 'Patient profile not found' });
      return;
    }

    res.json({
      patient: {
        name: memory.patient.name,
        doctorName: memory.patient.doctorName,
        conditions: memory.patient.conditions,
      },
      counts: {
        visits: memory.visits.length,
        tasks: memory.tasks.length,
        documents: memory.documents.length,
        recentMessages: memory.recentMessages.length,
      },
      latestVisit: memory.visits[0]
        ? {
            id: memory.visits[0].id,
            date: memory.visits[0].date,
            hasSummary: Boolean(memory.visits[0].summary),
            hasTranscript: Boolean(memory.visits[0].transcriptExcerpt),
          }
        : null,
    });
  } catch (err) {
    console.error('[GET /patient/saathi/context] Error:', err);
    res.status(500).json({ error: 'Could not load Saathi context' });
  }
});

/**
 * POST /api/patient/saathi/message
 * Browser STT/Text -> Saathi memory answer -> browser TTS.
 */
router.post('/message', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const message = String(req.body?.message ?? '').trim();
    const language = languageOrDefault(req.body?.language);
    const currentTab = typeof req.body?.currentTab === 'string' ? req.body.currentTab : undefined;

    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }
    if (message.length > 1200) {
      res.status(400).json({ error: 'Please ask a shorter question.' });
      return;
    }

    const memory = await buildPatientMemoryContext(req.userId!);
    if (!memory) {
      res.status(404).json({ error: 'Patient profile not found' });
      return;
    }

    if (isSaathiEmergency(message)) {
      const emergency = await buildEmergencyResponse(message, language, memory);
      res.json(emergency);
      return;
    }

    if (isLikelyAppGuideQuery(message)) {
      const localGuide = buildLocalSaathiResponse({ message, language, memory });
      const response: SaathiResponse = {
        ...sanitizeModelResponse(localGuide),
        role: 'assistant',
        provider: 'fallback',
      };
      await saveSaathiMessages(memory, message, response.answer);
      res.json(response);
      return;
    }

    let response: SaathiResponse;
    if (process.env.SAATHI_ENABLED !== 'false' && hasGeminiKey()) {
      response = await buildGeminiSaathiResponse({
        message,
        language,
        currentTab,
        memory,
      });
    } else {
      response = {
        ...sanitizeModelResponse(buildLocalSaathiResponse({ message, language, memory })),
        role: 'assistant',
        provider: 'fallback',
      };
    }

    await saveSaathiMessages(memory, message, response.answer);
    res.json(response);
  } catch (err) {
    console.error('[POST /patient/saathi/message] Error:', err);
    res.status(500).json({ error: 'Saathi is temporarily unavailable' });
  }
});

async function buildGeminiSaathiResponse(params: {
  message: string;
  language: SaathiLanguage;
  currentTab?: string;
  memory: SaathiPatientMemory;
}): Promise<SaathiResponse> {
  try {
    const memoryText = serializePatientMemory(params.memory);
    const raw = await geminiTextJson(
      buildSaathiSystemPrompt(params.language),
      buildSaathiUserPrompt({
        message: params.message,
        currentTab: params.currentTab,
        language: params.language,
        memoryText,
      }),
      { temperature: 0.2, maxOutputTokens: 1400 }
    );
    const parsed = parseJson(raw);
    return {
      ...sanitizeModelResponse(parsed),
      role: 'assistant',
      provider: 'gemini',
    };
  } catch (err) {
    console.warn('[saathi] Gemini failed, using local fallback:', err);
    return {
      ...sanitizeModelResponse(buildLocalSaathiResponse({
        message: params.message,
        language: params.language,
        memory: params.memory,
      })),
      role: 'assistant',
      provider: 'fallback',
    };
  }
}

async function buildEmergencyResponse(
  message: string,
  language: SaathiLanguage,
  memory: SaathiPatientMemory
): Promise<SaathiResponse> {
  const text = preferredEmergencyText(language);
  await saveEmergency(memory, message);
  return {
    role: 'emergency',
    answer: text,
    speakText: text,
    sources: [{ type: 'app_guide', title: 'Emergency guidance' }],
    uiActions: [],
    safetyLevel: 'urgent',
    provider: 'emergency',
  };
}

function sanitizeModelResponse(value: any): Omit<SaathiResponse, 'role' | 'provider'> {
  const sources = Array.isArray(value?.sources)
    ? value.sources
        .map((source: any) => ({
          type: sanitizeSourceType(source?.type),
          title: String(source?.title ?? '').slice(0, 90),
          date: source?.date ? String(source.date).slice(0, 24) : undefined,
        }))
        .filter((source: SaathiSource) => source.title)
        .slice(0, 4)
    : [];

  const uiActions = Array.isArray(value?.uiActions)
    ? value.uiActions
        .map((action: any) => sanitizeUiAction(action))
        .filter(Boolean)
        .slice(0, 3)
    : [];

  const guideStep = value?.guideStep && SAATHI_GUIDE_TARGETS.has(String(value.guideStep.target))
    ? {
        id: String(value.guideStep.id ?? 'guide_step').slice(0, 60),
        title: String(value.guideStep.title ?? 'Next step').slice(0, 60),
        instruction: String(value.guideStep.instruction ?? '').slice(0, 140),
        target: String(value.guideStep.target),
      }
    : undefined;

  return {
    answer: String(value?.answer ?? 'I could not find that in your saved care plan. Please confirm with your doctor.').slice(0, 1600),
    speakText: String(value?.speakText ?? value?.answer ?? '').slice(0, 900),
    sources,
    uiActions,
    guideStep,
    safetyLevel: sanitizeSafetyLevel(value?.safetyLevel),
  };
}

function sanitizeUiAction(action: any): SaathiUiAction | null {
  const type = String(action?.type ?? '');
  const target = String(action?.target ?? '');
  if (!['navigate', 'highlight', 'open_panel'].includes(type)) return null;
  if (!SAATHI_GUIDE_TARGETS.has(target)) return null;
  return {
    type: type as SaathiUiAction['type'],
    target,
    instruction: String(action?.instruction ?? '').slice(0, 140),
  };
}

function sanitizeSourceType(value: unknown): SaathiSource['type'] {
  const type = String(value ?? '');
  if (['visit', 'task', 'document', 'conversation', 'app_guide', 'vitals'].includes(type)) {
    return type as SaathiSource['type'];
  }
  return 'app_guide';
}

function sanitizeSafetyLevel(value: unknown): SaathiResponse['safetyLevel'] {
  const level = String(value ?? '');
  if (level === 'urgent' || level === 'caution' || level === 'normal') return level;
  return 'normal';
}

function parseJson(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned);
}

async function saveSaathiMessages(memory: SaathiPatientMemory, message: string, answer: string) {
  const visitId = memory.visits[0]?.id ?? null;
  try {
    await supabase.from('chat_messages').insert([
      {
        id: uuidv4(),
        patient_id: memory.patient.id,
        visit_id: visitId,
        role: 'user',
        content: `[Saathi] ${message}`,
        created_at: new Date().toISOString(),
      },
      {
        id: uuidv4(),
        patient_id: memory.patient.id,
        visit_id: visitId,
        role: 'assistant',
        content: answer,
        created_at: new Date().toISOString(),
      },
    ]);
  } catch (err) {
    console.warn('[saathi] Could not save chat history:', err);
  }
}

async function saveEmergency(memory: SaathiPatientMemory, message: string) {
  try {
    const msgId = uuidv4();
    const visitId = memory.visits[0]?.id ?? null;
    await supabase.from('chat_messages').insert({
      id: msgId,
      patient_id: memory.patient.id,
      visit_id: visitId,
      role: 'emergency',
      content: `[Saathi] ${message}`,
      created_at: new Date().toISOString(),
    });

    if (memory.patient.doctorId) {
      await supabase.from('escalations').insert({
        id: uuidv4(),
        patient_id: memory.patient.id,
        doctor_id: memory.patient.doctorId,
        severity: 'critical',
        type: 'SAATHI_EMERGENCY_KEYWORD',
        message: `${memory.patient.name} reported an emergency symptom to Saathi: "${message.slice(0, 120)}"`,
        triggered_by: 'safety_tripwire',
        chat_message_id: msgId,
        acknowledged: false,
        created_at: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.warn('[saathi] Could not save emergency escalation:', err);
  }
}

function isSaathiEmergency(message: string): boolean {
  const lower = message.toLowerCase();
  return [
    'chest pain',
    'chest tightness',
    'heart attack',
    'can\'t breathe',
    'cannot breathe',
    'difficulty breathing',
    'stroke',
    'unconscious',
    'severe bleeding',
    'suicidal',
    'want to die',
    'overdose',
    'seizure',
    'saans lene mein dikkat',
    'saanse nahi',
    'seene mein dard',
    'behosh',
    'behoshi',
    'सीने में दर्द',
    'सांस लेने में दिक्कत',
    'बेहोश',
    'खून बह',
  ].some((pattern) => lower.includes(pattern));
}

function isLikelyAppGuideQuery(message: string): boolean {
  const lower = message.toLowerCase();
  return [
    'kaise',
    'kaha',
    'where',
    'how do i',
    'how to',
    'what should i do',
    'aaj kya',
    'daily action',
    'pending task',
    'which button',
    'what button',
    'click',
    'confused',
    'upload',
    'browse files',
    'take photo',
    'notification',
    'complete task',
    'recording kaha',
    'app',
  ].some((pattern) => lower.includes(pattern));
}

export { router as saathiRouter };
