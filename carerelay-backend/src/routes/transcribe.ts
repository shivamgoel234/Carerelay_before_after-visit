import { Router, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requireDoctor, getDoctorId } from '../middleware/auth';
import { transcribeAudio } from '../lib/groq';
import { geminiPro } from '../lib/gemini';
import { buildTaskExtractionPrompt } from '../prompts';
import { supabase } from '../lib/supabase';
import type { ExtractionResult, ExtractedTask } from '../types';

const router = Router();

// Multer: Accept audio files up to 25MB in memory (Groq limit is 25MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/webm', 'audio/ogg', 'audio/mp4'];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only audio files are accepted'));
  },
});

/**
 * POST /api/transcribe
 * Accepts: multipart/form-data { audio: File, patient_id: string }
 * Returns: { visit_id, transcript, task_count, confidence }
 *
 * Full pipeline:
 *   1. Upload raw audio to Supabase Storage
 *   2. Transcribe with Groq Whisper large-v3
 *   3. Extract tasks with Gemini 2.0 Flash
 *   4. Save visit + tasks to DB as draft
 */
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

      // 1. Fetch patient details for AI context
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

      // 2. Upload audio to Supabase Storage
      const audioPath = `recordings/${patient_id}/${uuidv4()}.mp3`;
      const { error: storageError } = await supabase.storage
        .from('carerelay-audio')
        .upload(audioPath, req.file.buffer, {
          contentType: req.file.mimetype,
          cacheControl: '3600',
        });

      if (storageError) {
        console.error('Storage upload error:', storageError);
        // Non-fatal: continue without storage URL
      }

      // 3. Create visit record (status: processing)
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

      // 4. Transcribe with Groq Whisper large-v3
      console.log(`[Groq] Transcribing ${req.file.originalname} (${req.file.size} bytes)...`);
      const transcript = await transcribeAudio(
        req.file.buffer,
        req.file.originalname,
        req.file.mimetype
      );
      console.log(`[Groq] Transcript length: ${transcript.length} chars`);

      // 5. Extract tasks with Gemini 2.0 Flash
      console.log('[Gemini] Extracting tasks from transcript...');
      const prompt = buildTaskExtractionPrompt(transcript, patient);
      const geminiResult = await geminiPro.generateContent(prompt);
      const rawJson = geminiResult.response.text();

      let extracted: ExtractionResult;
      try {
        extracted = JSON.parse(rawJson);
      } catch (parseError) {
        console.error('[Gemini] Failed to parse JSON response:', rawJson);
        res.status(500).json({ error: 'AI task extraction failed — invalid JSON response' });
        return;
      }

      // 6. Update visit with transcript + summary + diagnoses
      await supabase.from('visits').update({
        transcript,
        summary: extracted.summary,
        diagnoses: extracted.diagnoses,
        status: 'draft',
        duration_seconds: Math.round(req.file.size / 16000), // rough estimate
      }).eq('id', visitId);

      // 7. Insert extracted tasks as drafts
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

      await supabase.from('tasks').insert(taskRows);

      // 8. Respond to the doctor
      const avgConfidence = extracted.tasks.reduce((sum, t) => sum + (t.confidence ?? 0.9), 0) / extracted.tasks.length;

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

export { router as transcribeRouter };
