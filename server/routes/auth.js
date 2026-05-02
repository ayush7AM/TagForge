import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDB } from '../db/connection.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate, registerSchema, loginSchema } from '../middleware/validate.js';

const router = Router();

const JWT_SECRET = process.env.JWT_SECRET || 'tagforge-dev-secret-change-in-production';
const JWT_EXPIRES_IN = '7d';
const SALT_ROUNDS = 10;

function createJWT(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * POST /api/auth/register
 */
router.post('/register', authLimiter, validate(registerSchema), async (req, res) => {
  const db = getDB();
  const { email, password } = req.validated;
  const normalizedEmail = email.toLowerCase();

  // Check existing
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
  const id = crypto.randomUUID();

  db.prepare(
    'INSERT INTO users (id, email, password) VALUES (?, ?, ?)'
  ).run(id, normalizedEmail, hashedPassword);

  const user = { id, email: normalizedEmail };
  const token = createJWT(user);

  // Auto-create a default session for the new user
  const sessionId = crypto.randomUUID();
  const model = process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash-lite';
  db.prepare(
    'INSERT INTO sessions (id, user_id, name, model) VALUES (?, ?, ?, ?)'
  ).run(sessionId, id, 'My First Session', model);

  res.status(201).json({ token, user });
});

/**
 * POST /api/auth/login
 */
router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const db = getDB();
  const { email, password } = req.validated;

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const token = createJWT(user);
  res.json({ token, user: { id: user.id, email: user.email } });
});

/**
 * GET /api/auth/me
 */
router.get('/me', (req, res) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const decoded = jwt.verify(authHeader.split(' ')[1], JWT_SECRET);
    res.json({ user: { id: decoded.sub, email: decoded.email } });
  } catch {
    return res.status(401).json({ error: 'Token invalid or expired' });
  }
});

export default router;
