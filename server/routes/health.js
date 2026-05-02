import { Router } from 'express';

const router = Router();

const startedAt = Date.now();

/**
 * GET /api/health
 * Health check endpoint for monitoring and Railway deployment checks.
 */
router.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'tagforge-server',
    version: '1.0.0',
    uptime: Math.round((Date.now() - startedAt) / 1000),
    model: process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite',
    timestamp: new Date().toISOString(),
  });
});

export default router;
