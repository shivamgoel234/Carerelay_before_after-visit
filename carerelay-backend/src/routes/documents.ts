import { Router, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requirePatient } from '../middleware/auth';
import { supabase } from '../lib/supabase';
import { openRouterDocumentJson } from '../lib/openrouter';
import { buildDocumentAnalysisPrompt } from '../prompts';

const router = Router();

// Multer: Accept document files up to 10MB in memory
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/heic',
    ];
    if (allowed.includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only PDF and image files are accepted'));
  },
});

/**
 * GET /api/patient/documents
 * Returns all documents uploaded by the logged-in patient.
 */
router.get(
  '/documents',
  authenticate,
  requirePatient,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { data: patient } = await supabase
        .from('patients')
        .select('id')
        .eq('user_id', req.userId)
        .single();

      if (!patient) {
        res.status(404).json({ error: 'Patient not found' });
        return;
      }

      const { data: documents, error } = await supabase
        .from('documents')
        .select('*')
        .eq('patient_id', patient.id)
        .order('uploaded_at', { ascending: false });

      if (error) throw error;

      res.json({ documents: documents ?? [] });
    } catch (err) {
      console.error('[GET /patient/documents] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * POST /api/patient/upload-document
 * Accepts: multipart/form-data { file: File, type?: string }
 * Pipeline:
 *   1. Upload file to Supabase Storage
 *   2. Insert document row (status: processing)
 *   3. Run OpenRouter document analysis
 *   4. Update document with AI summary + link to task
 *   5. Return the completed document record
 */
router.post(
  '/upload-document',
  authenticate,
  requirePatient,
  upload.single('file'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No file provided' });
        return;
      }

      const { data: patient } = await supabase
        .from('patients')
        .select('id, name')
        .eq('user_id', req.userId)
        .single();

      if (!patient) {
        res.status(404).json({ error: 'Patient not found' });
        return;
      }

      const docId = uuidv4();
      const ext = req.file.originalname.split('.').pop() ?? 'pdf';
      const storagePath = `documents/${patient.id}/${docId}.${ext}`;
      const docType = req.body.type ?? 'Document';

      // 1. Upload to Supabase Storage
      await ensureBucket('carerelay-documents');
      const { error: storageError } = await supabase.storage
        .from('carerelay-documents')
        .upload(storagePath, req.file.buffer, {
          contentType: req.file.mimetype,
          cacheControl: '3600',
        });

      if (storageError) {
        console.error('[Documents] Storage upload error:', storageError);
        // Non-fatal: continue without storage URL
      }

      // 2. Insert document record with processing status
      await supabase.from('documents').insert({
        id: docId,
        patient_id: patient.id,
        name: req.file.originalname,
        type: docType,
        storage_path: storageError ? null : storagePath,
        status: 'processing',
        uploaded_at: new Date().toISOString(),
      });

      // 3. Fetch patient's active tasks for context
      const { data: tasks } = await supabase
        .from('tasks')
        .select('id, title, category')
        .eq('patient_id', patient.id)
        .neq('status', 'rejected')
        .limit(15);

      // 4. OpenRouter document analysis
      let aiSummary: string | null = null;
      let linkedTaskId: string | null = null;

      try {
        const prompt = buildDocumentAnalysisPrompt(docType, patient.name, tasks ?? []);

        const rawJson = await openRouterDocumentJson(prompt, {
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
        });
        const parsed = parseJsonResponse(rawJson);
        aiSummary = parsed.summary ?? null;
        linkedTaskId = parsed.linkedTaskId ?? null;
      } catch (aiErr) {
        console.error('[Documents] AI analysis failed:', aiErr);
        aiSummary = buildFallbackDocumentSummary(req.file.originalname, docType, req.file.mimetype);
      }

      // 5. Update document with AI results
      const finalStatus = linkedTaskId ? 'linked' : 'complete';
      const { data: updatedDoc } = await supabase
        .from('documents')
        .update({
          ai_summary: aiSummary,
          linked_task_id: linkedTaskId,
          status: finalStatus,
        })
        .eq('id', docId)
        .select()
        .single();

      res.json({
        document: updatedDoc ?? {
          id: docId,
          patient_id: patient.id,
          name: req.file.originalname,
          type: docType,
          storage_path: storageError ? undefined : storagePath,
          ai_summary: aiSummary,
          linked_task_id: linkedTaskId,
          status: finalStatus,
          uploaded_at: new Date().toISOString(),
        },
      });
    } catch (err) {
      console.error('[POST /patient/upload-document] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

function parseJsonResponse(raw: string): any {
  const trimmed = raw.trim();
  const withoutFence = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(withoutFence);
}

function buildFallbackDocumentSummary(filename: string, documentType: string, mimeType: string): string {
  const fileKind = mimeType === 'application/pdf' ? 'PDF' : 'image';
  return `${documentType} uploaded successfully as ${filename}. AI extraction is temporarily unavailable, so please review the ${fileKind} details manually or share it with your doctor.`;
}

async function ensureBucket(bucketName: string): Promise<void> {
  const { error: getError } = await supabase.storage.getBucket(bucketName);
  if (!getError) return;

  const { error: createError } = await supabase.storage.createBucket(bucketName, {
    public: false,
    fileSizeLimit: 10 * 1024 * 1024,
  });

  if (createError && !String(createError.message).toLowerCase().includes('already exists')) {
    console.error(`[Documents] Could not create storage bucket ${bucketName}:`, createError);
  }
}

export { router as documentsRouter };
