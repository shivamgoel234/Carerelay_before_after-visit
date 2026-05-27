import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

import { transcribeRouter } from './routes/transcribe';
import { chatRouter } from './routes/chat';
import { planRouter } from './routes/plan';
import { patientRouter } from './routes/patient';
import { doctorRouter } from './routes/doctor';
import { documentsRouter } from './routes/documents';

const app = express();
const PORT = process.env.PORT ?? 3001;

// ── Middleware ─────────────────────────────────────────────────────────────

app.use(cors({
  origin: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  credentials: true,
}));

// JSON body parser (not for multipart — multer handles that per-route)
app.use(express.json({ limit: '10mb' }));

// ── Health check ──────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'CareRelay Backend',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// ── API Routes ─────────────────────────────────────────────────────────────

app.use('/api', transcribeRouter);   // POST /api/transcribe
app.use('/api', chatRouter);         // POST /api/chat, GET /api/chat/history
app.use('/api', planRouter);         // POST /api/approve-plan, GET /api/pending-drafts
app.use('/api/patient', patientRouter); // GET /api/patient/dashboard, POST /api/patient/complete-task
app.use('/api/patient', documentsRouter); // GET /api/patient/documents, POST /api/patient/upload-document
app.use('/api/doctor', doctorRouter);   // GET /api/doctor/dashboard, GET /api/doctor/patients

// ── Global error handler ──────────────────────────────────────────────────

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Unhandled Error]', err);
  res.status(500).json({ error: 'Internal server error', message: err.message });
});

// ── Start ─────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════╗
║     CareRelay Backend — Running 🚀         ║
╠═══════════════════════════════════════════╣
║  Port   : ${PORT}                           ║
║  Health : http://localhost:${PORT}/health    ║
╚═══════════════════════════════════════════╝
  `);
});

export default app;
