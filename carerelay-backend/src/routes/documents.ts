import { Router, Response } from 'express';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import { AuthRequest, authenticate, requirePatient } from '../middleware/auth';
import { supabase } from '../lib/supabase';
import { geminiPro } from '../lib/gemini';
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
 *   3. Run Gemini document analysis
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

      // 4. Gemini document analysis
      let aiSummary: string | null = null;
      let linkedTaskId: string | null = null;

      try {
        const prompt = buildDocumentAnalysisPrompt(docType, patient.name, tasks ?? []);

        // Convert buffer to base64 for Gemini
        const base64Data = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype as 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

        const result = await geminiPro.generateContent([
          {
            inlineData: {
              mimeType,
              data: base64Data,
            },
          },
          { text: prompt },
        ]);

        const rawJson = result.response.text();
        const parsed = JSON.parse(rawJson);
        aiSummary = parsed.summary ?? null;
        linkedTaskId = parsed.linkedTaskId ?? null;
      } catch (aiErr) {
        console.error('[Documents] AI analysis failed:', aiErr);
        // Non-fatal: document saved without AI summary
      }

      // 5. Update document with AI results
      const finalStatus = linkedTaskId ? 'linked' : aiSummary ? 'complete' : 'processing';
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
        document: updatedDoc ?? { id: docId, name: req.file.originalname, status: finalStatus },
      });
    } catch (err) {
      console.error('[POST /patient/upload-document] Error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export { router as documentsRouter };
