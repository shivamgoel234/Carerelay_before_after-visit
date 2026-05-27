import { Router, Response } from 'express';
import { AuthRequest, authenticate, requirePatient } from '../middleware/auth';
import { geminiChat } from '../lib/gemini';
import { isEmergency, buildChatSystemPrompt } from '../prompts';
import { supabase } from '../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

/**
 * POST /api/chat
 * Body: { message: string, visit_id: string }
 *
 * Full RAG chat pipeline:
 *   1. Safety tripwire check (instant — before any AI call)
 *   2. Load patient visit context from DB
 *   3. Build Gemini system prompt with full visit context
 *   4. Stream Gemini response
 *   5. Save both messages to DB
 *   6. If emergency → create escalation record (triggers Supabase Realtime to doctor)
 */
router.post('/chat', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { message, visit_id } = req.body;

    if (!message || !visit_id) {
      res.status(400).json({ error: 'message and visit_id are required' });
      return;
    }

    // 1. Instant safety tripwire check — no AI call needed
    if (isEmergency(message)) {
      await handleEmergency(req.userId!, message, visit_id, req);
      res.json({
        role: 'emergency',
        content: '',
        isEmergency: true,
      });
      return;
    }

    // 2. Load patient context from DB
    const { data: patient, error: patientError } = await supabase
      .from('patients')
      .select('id, name, doctor_id')
      .eq('user_id', req.userId)
      .single();

    if (patientError || !patient) {
      res.status(404).json({ error: 'Patient profile not found' });
      return;
    }

    // 3. Load visit + doctor info
    const { data: visit, error: visitError } = await supabase
      .from('visits')
      .select(`
        summary, date, specialty,
        diagnoses, medications_changed, tests_ordered,
        doctors (name)
      `)
      .eq('id', visit_id)
      .eq('patient_id', patient.id)
      .single();

    if (visitError || !visit) {
      res.status(404).json({ error: 'Visit not found' });
      return;
    }

    // 4. Load approved tasks for this patient
    const { data: tasks } = await supabase
      .from('tasks')
      .select('id, title, category, status')
      .eq('patient_id', patient.id)
      .neq('status', 'rejected')
      .order('created_at', { ascending: false })
      .limit(20);

    // 5. Load previous chat messages for context window (last 6 messages)
    const { data: history } = await supabase
      .from('chat_messages')
      .select('role, content')
      .eq('patient_id', patient.id)
      .eq('visit_id', visit_id)
      .order('created_at', { ascending: false })
      .limit(6);

    const doctorName = (visit as any).doctors?.name ?? 'your doctor';
    const visitDate = new Date(visit.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

    // 6. Build system prompt with full visit context
    const systemPrompt = buildChatSystemPrompt(
      patient.name,
      doctorName,
      visitDate,
      visit.summary ?? '',
      tasks ?? [],
      visit.diagnoses ?? [],
      visit.medications_changed ?? [],
    );

    // 7. Build conversation history for Gemini (last N turns)
    const chatHistory = (history ?? [])
      .reverse()
      .filter((m: any) => m.role === 'user' || m.role === 'assistant')
      .map((m: any) => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.content }],
      }));

    // 8. Call Gemini with RAG context
    const chat = geminiChat.startChat({
      history: chatHistory,
      systemInstruction: systemPrompt,
    });

    const result = await chat.sendMessage(message);
    const aiResponse = result.response.text();

    // 9. Save both messages to DB
    const userMsgId = uuidv4();
    await supabase.from('chat_messages').insert([
      {
        id: userMsgId,
        patient_id: patient.id,
        visit_id,
        role: 'user',
        content: message,
        created_at: new Date().toISOString(),
      },
      {
        id: uuidv4(),
        patient_id: patient.id,
        visit_id,
        role: 'assistant',
        content: aiResponse,
        created_at: new Date().toISOString(),
      },
    ]);

    res.json({
      role: 'assistant',
      content: aiResponse,
      isEmergency: false,
    });

  } catch (err) {
    console.error('[POST /chat] Error:', err);
    res.status(500).json({ error: 'Chat service temporarily unavailable' });
  }
});

/**
 * GET /api/chat/history
 * Returns chat history for a visit (for resuming conversation on page load)
 */
router.get('/chat/history', authenticate, requirePatient, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { visit_id } = req.query;
    if (!visit_id) { res.status(400).json({ error: 'visit_id required' }); return; }

    const { data: patient } = await supabase
      .from('patients').select('id').eq('user_id', req.userId).single();

    if (!patient) { res.status(404).json({ error: 'Patient not found' }); return; }

    const { data: messages } = await supabase
      .from('chat_messages')
      .select('id, role, content, created_at')
      .eq('patient_id', patient.id)
      .eq('visit_id', visit_id as string)
      .order('created_at', { ascending: true });

    res.json({ messages: messages ?? [] });
  } catch (err) {
    console.error('[GET /chat/history] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Creates an escalation record in DB which triggers Supabase Realtime
 * → Doctor's sidebar badge updates INSTANTLY.
 */
async function handleEmergency(
  patientUserId: string,
  message: string,
  visitId: string,
  req: AuthRequest
): Promise<void> {
  try {
    const { data: patient } = await supabase
      .from('patients').select('id, doctor_id, name').eq('user_id', patientUserId).single();

    if (!patient) return;

    const msgId = uuidv4();

    // Save emergency message to chat
    await supabase.from('chat_messages').insert({
      id: msgId,
      patient_id: patient.id,
      visit_id: visitId,
      role: 'emergency',
      content: message,
      created_at: new Date().toISOString(),
    });

    // Create escalation — Supabase Realtime pushes this to doctor's dashboard
    await supabase.from('escalations').insert({
      id: uuidv4(),
      patient_id: patient.id,
      doctor_id: patient.doctor_id,
      severity: 'critical',
      type: 'EMERGENCY_KEYWORD_DETECTED',
      message: `${patient.name} reported an emergency symptom: "${message.slice(0, 120)}"`,
      triggered_by: 'safety_tripwire',
      chat_message_id: msgId,
      acknowledged: false,
      created_at: new Date().toISOString(),
    });

    console.log(`[EMERGENCY] Escalation created for patient ${patient.name}`);
  } catch (err) {
    console.error('[handleEmergency] Failed to create escalation:', err);
  }
}

export { router as chatRouter };
