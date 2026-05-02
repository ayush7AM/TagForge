import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { initDB } from './db/connection.js';
import annotateRouter from './routes/annotate.js';
import authRouter from './routes/auth.js';
import sessionsRouter from './routes/sessions.js';
import healthRouter from './routes/health.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ── Initialize Database ──────────────────────────────────────────────────────
initDB();

// ── Security Headers ──────────────────────────────────────────────────────────
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", process.env.CORS_ORIGIN || 'http://localhost:5173'],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter);
app.use('/api/annotate', annotateRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/health', healthRouter);

// ── 404 Handler ───────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n  ⚡ TagForge Server`);
  console.log(`  → Port:    ${PORT}`);
  console.log(`  → CORS:    ${process.env.CORS_ORIGIN || 'http://localhost:5173'}`);
  console.log(`  → Model:   ${process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite'}`);
  console.log(`  → Auth:    JWT (self-contained)`);
  console.log(`  → Health:  http://localhost:${PORT}/api/health\n`);
});

export default app;
