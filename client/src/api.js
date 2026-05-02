/* ═══════════════════════════════════════════════════════════════════════════
   api.js — Backend API client (sessions, annotations, AI proxy)
   Phase 4: Full database-backed CRUD
   ═══════════════════════════════════════════════════════════════════════════ */

import { getAccessToken } from './auth.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';

function headers() {
  const h = { 'Content-Type': 'application/json' };
  const token = getAccessToken();
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

async function request(method, path, body) {
  const opts = { method, headers: headers() };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API_BASE}${path}`, opts);

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Server error (${res.status})`);
  }

  return res.json();
}

// ── AI Annotation ───────────────────────────────────────────────────────────

export function annotateText(text) {
  return request('POST', '/api/annotate', { text });
}

// ── Sessions ────────────────────────────────────────────────────────────────

export function listSessions() {
  return request('GET', '/api/sessions');
}

export function getSession(id) {
  return request('GET', `/api/sessions/${id}`);
}

export function createSession(name) {
  return request('POST', '/api/sessions', { name });
}

export function renameSession(id, name) {
  return request('PATCH', `/api/sessions/${id}`, { name });
}

export function deleteSession(id) {
  return request('DELETE', `/api/sessions/${id}`);
}

// ── Annotations ─────────────────────────────────────────────────────────────

export function createAnnotation(sessionId, annotation) {
  return request('POST', `/api/sessions/${sessionId}/annotations`, annotation);
}

export function updateAnnotation(id, updates) {
  return request('PATCH', `/api/sessions/annotations/${id}`, updates);
}

export function deleteAnnotationAPI(id) {
  return request('DELETE', `/api/sessions/annotations/${id}`);
}
