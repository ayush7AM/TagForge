import { Router } from 'express';
import { getDB } from '../db/connection.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { z } from 'zod';

const router = Router();

// All session routes require authentication
router.use(requireAuth);

// ── Validation Schemas ──────────────────────────────────────────────────────

const createSessionSchema = z.object({
  name: z.string().trim().min(1, 'Session name is required').max(100),
});

const updateAnnotationSchema = z.object({
  sentiment: z.enum(['positive', 'negative', 'neutral', 'mixed']).optional(),
  intent: z.enum(['question', 'request', 'complaint', 'feedback']).optional(),
});

// ── Session CRUD ────────────────────────────────────────────────────────────

/**
 * POST /api/sessions — Create a new annotation session
 */
router.post('/', validate(createSessionSchema), (req, res) => {
  const db = getDB();
  const { name } = req.validated;
  const id = crypto.randomUUID();
  const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite';

  db.prepare(
    `INSERT INTO sessions (id, user_id, name, model) VALUES (?, ?, ?, ?)`
  ).run(id, req.user.id, name, model);

  const session = db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(id);

  res.status(201).json(session);
});

/**
 * GET /api/sessions — List all sessions for the current user
 */
router.get('/', (req, res) => {
  const db = getDB();

  const sessions = db.prepare(`
    SELECT s.*, COUNT(a.id) as annotation_count
    FROM sessions s
    LEFT JOIN annotations a ON a.session_id = s.id
    WHERE s.user_id = ?
    GROUP BY s.id
    ORDER BY s.updated_at DESC
  `).all(req.user.id);

  res.json(sessions);
});

/**
 * GET /api/sessions/:id — Get a session with all its annotations
 */
router.get('/:id', (req, res) => {
  const db = getDB();
  const session = db.prepare(
    `SELECT * FROM sessions WHERE id = ? AND user_id = ?`
  ).get(req.params.id, req.user.id);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const annotations = db.prepare(
    `SELECT * FROM annotations WHERE session_id = ? ORDER BY created_at DESC`
  ).all(req.params.id);

  res.json({ ...session, annotations });
});

/**
 * PATCH /api/sessions/:id — Rename a session
 */
router.patch('/:id', validate(createSessionSchema), (req, res) => {
  const db = getDB();
  const { name } = req.validated;

  const result = db.prepare(
    `UPDATE sessions SET name = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
  ).run(name, req.params.id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const session = db.prepare(`SELECT * FROM sessions WHERE id = ?`).get(req.params.id);
  res.json(session);
});

/**
 * DELETE /api/sessions/:id — Delete a session and all its annotations
 */
router.delete('/:id', (req, res) => {
  const db = getDB();

  const result = db.prepare(
    `DELETE FROM sessions WHERE id = ? AND user_id = ?`
  ).run(req.params.id, req.user.id);

  if (result.changes === 0) {
    return res.status(404).json({ error: 'Session not found' });
  }

  res.json({ message: 'Session deleted' });
});

// ── Annotation CRUD ─────────────────────────────────────────────────────────

/**
 * POST /api/sessions/:id/annotations — Add annotation to a session
 */
router.post('/:id/annotations', (req, res) => {
  const db = getDB();

  // Verify session belongs to user
  const session = db.prepare(
    `SELECT id FROM sessions WHERE id = ? AND user_id = ?`
  ).get(req.params.id, req.user.id);

  if (!session) {
    return res.status(404).json({ error: 'Session not found' });
  }

  const { id, text, sentiment, intent, confidence, reasoning, is_fallback } = req.body;

  const annoId = id || crypto.randomUUID();

  db.prepare(`
    INSERT INTO annotations (id, session_id, text, sentiment, intent, confidence, reasoning, is_fallback)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(annoId, req.params.id, text, sentiment, intent, confidence, reasoning, is_fallback ? 1 : 0);

  // Touch session updated_at
  db.prepare(`UPDATE sessions SET updated_at = datetime('now') WHERE id = ?`).run(req.params.id);

  const annotation = db.prepare(`SELECT * FROM annotations WHERE id = ?`).get(annoId);
  res.status(201).json(annotation);
});

/**
 * PATCH /api/annotations/:id — Update label on an annotation
 */
router.patch('/annotations/:id', validate(updateAnnotationSchema), (req, res) => {
  const db = getDB();

  // Verify annotation belongs to user's session
  const anno = db.prepare(`
    SELECT a.* FROM annotations a
    JOIN sessions s ON s.id = a.session_id
    WHERE a.id = ? AND s.user_id = ?
  `).get(req.params.id, req.user.id);

  if (!anno) {
    return res.status(404).json({ error: 'Annotation not found' });
  }

  const updates = req.validated;
  const fields = Object.keys(updates);
  if (fields.length === 0) {
    return res.status(400).json({ error: 'No fields to update' });
  }

  const setClause = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f]);

  db.prepare(
    `UPDATE annotations SET ${setClause}, updated_at = datetime('now') WHERE id = ?`
  ).run(...values, req.params.id);

  // Touch session updated_at
  db.prepare(`UPDATE sessions SET updated_at = datetime('now') WHERE id = ?`).run(anno.session_id);

  const updated = db.prepare(`SELECT * FROM annotations WHERE id = ?`).get(req.params.id);
  res.json(updated);
});

/**
 * DELETE /api/annotations/:id — Delete a single annotation
 */
router.delete('/annotations/:id', (req, res) => {
  const db = getDB();

  const anno = db.prepare(`
    SELECT a.session_id FROM annotations a
    JOIN sessions s ON s.id = a.session_id
    WHERE a.id = ? AND s.user_id = ?
  `).get(req.params.id, req.user.id);

  if (!anno) {
    return res.status(404).json({ error: 'Annotation not found' });
  }

  db.prepare(`DELETE FROM annotations WHERE id = ?`).run(req.params.id);

  // Touch session updated_at
  db.prepare(`UPDATE sessions SET updated_at = datetime('now') WHERE id = ?`).run(anno.session_id);

  res.json({ message: 'Annotation deleted' });
});

export default router;
