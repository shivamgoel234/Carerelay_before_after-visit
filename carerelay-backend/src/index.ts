import http from 'node:http';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

import { transcribeRouter } from './routes/transcribe';
import { chatRouter } from './routes/chat';
import { planRouter } from './routes/plan';
import { patientRouter } from './routes/patient';
import { doctorRouter } from './routes/doctor';
import { documentsRouter } from './routes/documents';
import { saathiRouter } from './routes/saathi';
import { coreRouter } from './routes/core';
import { apiRouter as vitalScanRouter } from './vitalscan/routes/index.js';
import { attachRequestMeta as attachVitalScanRequestMeta } from './vitalscan/utils/response.js';
import { generalLimiter as vitalScanLimiter } from './vitalscan/middleware/rate-limiter.js';
import { errorHandler as vitalScanErrorHandler } from './vitalscan/middleware/error-handler.js';
import { healthCheck as vitalScanHealthCheck, closePool as closeVitalScanPool } from './vitalscan/db/pool.js';
import { createWsServer } from './vitalscan/websocket/ws-server.js';
import { createQueues } from './vitalscan/jobs/queue.js';

const PORT = Number(process.env.PORT ?? 3001);
const FRONTEND_URL = process.env.FRONTEND_URL ?? 'http://localhost:5173';
function localOriginVariants(origin: string): string[] {
  try {
    const url = new URL(origin);
    if (!['localhost', '127.0.0.1'].includes(url.hostname)) return [origin];
    const siblingHost = url.hostname === 'localhost' ? '127.0.0.1' : 'localhost';
    return [origin, `${url.protocol}//${siblingHost}${url.port ? `:${url.port}` : ''}`];
  } catch {
    return [origin];
  }
}

const allowedCorsOrigins = new Set([
  ...localOriginVariants(FRONTEND_URL),
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  ...(process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean),
]);
const projectRoot = path.resolve(__dirname, '..');
const frontendDist = path.resolve(projectRoot, '../carerelay-app/dist');
const vitalScanIndex = path.join(frontendDist, 'vitalscan', 'index.html');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedCorsOrigins.has(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  }));

  app.use(express.json({ limit: '10mb' }));

  app.get('/health', async (_req, res) => {
    const vitalScan = await vitalScanHealthCheck();
    res.json({
      status: 'ok',
      careRelay: 'ok',
      vitalScan: vitalScan.ok ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    });
  });

  app.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CareRelay Backend API',
      health: '/health',
      frontend: FRONTEND_URL,
    });
  });

  app.use('/api', transcribeRouter);
  app.use('/api', chatRouter);
  app.use('/api', planRouter);
  app.use('/api', coreRouter);
  app.use('/api/patient', patientRouter);
  app.use('/api/patient', documentsRouter);
  app.use('/api/patient/saathi', saathiRouter);
  app.use('/api/doctor', doctorRouter);

  app.use('/api/v1', attachVitalScanRequestMeta, vitalScanLimiter, vitalScanRouter);
  app.use('/api/v1', vitalScanErrorHandler);

  app.use(express.static(frontendDist, { extensions: ['html'] }));
  app.get(['/vitalscan', '/vitalscan/'], (_req, res) => {
    res.sendFile(vitalScanIndex);
  });

  app.get('*', (req, res, next) => {
    if (
      req.path.startsWith('/api/') ||
      req.path.startsWith('/ws') ||
      req.path.startsWith('/vitalscan/')
    ) {
      return next();
    }
    return res.sendFile(path.join(frontendDist, 'index.html'));
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Unhandled Error]', err);
    res.status(500).json({ error: 'Internal server error', message: err.message });
  });

  return app;
}

export function startServer() {
  const app = createApp();
  const server = http.createServer(app);
  const wss = createWsServer(server);
  const queues = createQueues();

  server.listen(PORT, () => {
    console.log(`CareRelay + VitalScan running at http://localhost:${PORT}`);
    console.log(`Health: http://localhost:${PORT}/health`);
  });

  async function shutdown(signal: string) {
    console.log(`Shutting down after ${signal}`);
    wss.close();
    server.close(async () => {
      await closeVitalScanPool();
      if ('connection' in queues && queues.connection) await queues.connection.quit();
      process.exit(0);
    });
  }

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  return { app, server, wss, queues };
}

if (require.main === module) {
  startServer();
}

export default createApp();
