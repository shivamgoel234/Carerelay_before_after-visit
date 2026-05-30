import { Router, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requireDoctor, getDoctorId } from '../middleware/auth';
import { transcribeAudio } from '../lib/groq';
import { openRouterJson } from '../lib/openrouter';
import { buildTaskExtractionPrompt } from '../prompts';
import { supabase } from '../lib/supabase';
import type { ExtractionResult, ExtractedTask } from '../types';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only audio files are accepted'));
  },
});

router.post(
  '/transcribe',
  authenticate,
  requireDoctor,
  upload.single('audio'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No audio file provided' });
        return;
      }

      const { patient_id } = req.body;
      if (!patient_id) {
        res.status(400).json({ error: 'patient_id is required' });
        return;
      }

      const { data: patient, error: patientError } = await supabase
        .from('patients')
        .select('*')
        .eq('id', patient_id)
        .single();

      if (patientError || !patient) {
        res.status(404).json({ error: 'Patient not found' });
        return;
      }

      const doctorId = await getDoctorId(req.userId!);
      if (!doctorId) {
        res.status(404).json({ error: 'Doctor profile not found' });
        return;
      }

      const audioPath = `recordings/${patient_id}/${uuidv4()}.${extensionForMime(req.file.mimetype)}`;
      await ensureBucket('carerelay-audio');
      const { error: storageError } = await supabase.storage
        .from('carerelay-audio')
        .upload(audioPath, req.file.buffer, {
          contentType: req.file.mimetype,
          cacheControl: '3600',
        });

      if (storageError) {
        console.error('[Transcribe] Storage upload error:', storageError);
      }

      const visitId = uuidv4();
      await supabase.from('visits').insert({
        id: visitId,
        patient_id,
        doctor_id: doctorId,
        date: new Date().toISOString(),
        audio_url: storageError ? null : audioPath,
        status: 'processing',
        specialty: 'Internal Medicine',
        created_at: new Date().toISOString(),
      });

      console.log(`[Groq] Transcribing ${req.file.originalname} (${req.file.size} bytes)...`);
      const transcript = await transcribeAudio(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      console.log(`[Groq] Transcript length: ${transcript.length} chars`);

      console.log('[OpenRouter] Extracting tasks from transcript...');
      const prompt = buildTaskExtractionPrompt(transcript, patient);
      let extracted: ExtractionResult;
      try {
        const rawJson = await openRouterJson(prompt, { temperature: 0.1, maxTokens: 3200 });
        extracted = parseExtractionResponse(rawJson);
      } catch (extractionError) {
        console.error('[OpenRouter] Task extraction failed, creating reviewable fallback draft:', extractionError);
        extracted = buildFallbackExtraction(transcript);
      }

      await supabase.from('visits').update({
        transcript,
        summary: extracted.summary,
        diagnoses: extracted.diagnoses,
        status: 'draft',
        duration_seconds: Math.max(1, Math.round(req.file.size / 16000)),
      }).eq('id', visitId);

      const taskRows = extracted.tasks.map((t: ExtractedTask) => ({
        id: uuidv4(),
        visit_id: visitId,
        patient_id,
        title: t.title,
        description: t.description,
        category: t.category,
        priority: t.priority,
        status: 'pending',
        due_date: t.dueDate,
        due_window: t.dueWindow,
        recurring: t.recurring,
        recurring_frequency: t.recurringFrequency ?? null,
        why_it_matters: t.whyItMatters,
        how_to: t.howTo,
        doctor_note: t.doctorNote ?? null,
        source_quote: t.sourceQuote,
        source_timestamp: t.sourceTimestamp,
        confidence: t.confidence,
        ai_extracted: true,
        created_at: new Date().toISOString(),
      }));

      if (taskRows.length > 0) {
        await supabase.from('tasks').insert(taskRows);
      }

      const avgConfidence = extracted.tasks.reduce((sum, t) => sum + (t.confidence ?? 0.9), 0) / Math.max(extracted.tasks.length, 1);

      res.json({
        visit_id: visitId,
        task_count: extracted.tasks.length,
        confidence: Math.round(avgConfidence * 100) / 100,
        transcript_length: transcript.length,
        summary: extracted.summary,
      });
    } catch (err) {
      console.error('[POST /transcribe] Error:', err);
      res.status(500).json({ error: 'Internal server error during transcription pipeline' });
    }
  }
);

function parseExtractionResponse(raw: string): ExtractionResult {
  const cleaned = raw.trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as ExtractionResult;
}

function buildFallbackExtraction(transcript: string): ExtractionResult {
  const shortTranscript = transcript.trim().replace(/\s+/g, ' ');
  return {
    summary: shortTranscript
      ? `AI extraction needs doctor review. Transcript captured: ${shortTranscript.slice(0, 280)}${shortTranscript.length > 280 ? '...' : ''}`
      : 'Recording was captured, but no clear transcript was produced. Please review the audio and add tasks manually.',
    diagnoses: [],
    tasks: [
      {
        title: 'Review visit transcript and confirm care plan',
        description: 'Review the captured conversation and add or edit the patient tasks before sending the plan.',
        category: 'documentation',
        priority: 'P2',
        dueDate: 'Today',
        dueWindow: 'Today',
        recurring: false,
        recurringFrequency: undefined,
        whyItMatters: 'The patient should only receive tasks after the doctor confirms the plan.',
        howTo: ['Open this draft', 'Review the transcript summary', 'Add, edit, approve, or reject tasks'],
        doctorNote: 'Automatic task extraction was unavailable for this recording.',
        sourceQuote: shortTranscript.slice(0, 180) || 'No transcript available',
        sourceTimestamp: '00:00',
        confidence: 0.45,
        aiExtracted: true,
      },
    ],
  };
}

function extensionForMime(mimeType: string): string {
  if (mimeType.includes('webm')) return 'webm';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mp4')) return 'm4a';
  return 'mp3';
}

async function ensureBucket(bucketName: string): Promise<void> {
  const { error: getError } = await supabase.storage.getBucket(bucketName);
  if (!getError) return;

  const { error: createError } = await supabase.storage.createBucket(bucketName, {
    public: false,
    fileSizeLimit: 25 * 1024 * 1024,
  });

  if (createError && !String(createError.message).toLowerCase().includes('already exists')) {
    console.error(`[Transcribe] Could not create storage bucket ${bucketName}:`, createError);
  }
}

export { router as transcribeRouter };
