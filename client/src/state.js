/* ═══════════════════════════════════════════════════════════════════════════
   state.js — Application state (sessions + annotations)
   Phase 5: Undo/redo stack, confidence filter, batch support
   ═══════════════════════════════════════════════════════════════════════════ */

import { generateId } from './utils.js';

// ── Current State ───────────────────────────────────────────────────────────

let sessions = [];
let activeSessionId = null;
let annotations = [];
let confidenceThreshold = 0; // 0 = show all

/** Undo/Redo stacks (command pattern) */
let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 20;

// ── Tag Definitions ─────────────────────────────────────────────────────────

export const SENTIMENT_TAGS = [
  { label: 'Positive', key: 'positive', color: 'var(--pos)', bg: 'var(--pos-bg)' },
  { label: 'Negative', key: 'negative', color: 'var(--neg)', bg: 'var(--neg-bg)' },
  { label: 'Neutral',  key: 'neutral',  color: 'var(--neu)', bg: 'var(--neu-bg)' },
  { label: 'Mixed',    key: 'mixed',    color: 'var(--mixed)', bg: 'var(--mixed-bg)' },
];

export const INTENT_TAGS = [
  { label: 'Question',  key: 'question',  color: 'var(--question)', bg: 'var(--question-bg)' },
  { label: 'Request',   key: 'request',   color: 'var(--request)',  bg: 'var(--request-bg)' },
  { label: 'Complaint', key: 'complaint', color: 'var(--complaint)', bg: 'var(--complaint-bg)' },
  { label: 'Feedback',  key: 'feedback',  color: 'var(--feedback)', bg: 'var(--feedback-bg)' },
];

export const SAMPLES = [
  "The product broke after just two days. This is completely unacceptable for the price I paid.",
  "Absolutely love this! The team responded within minutes and solved my issue perfectly. 10/10.",
  "I would like a full refund please. I never received my order and it's been 3 weeks now.",
  "The packaging looks beautiful and delivery was fast, but the product quality is disappointing.",
  "Can someone explain how to reset my password? I've tried everything and nothing works.",
  "Order #4821 has been dispatched and will arrive in 3-5 business days.",
];

// ── Session Accessors ───────────────────────────────────────────────────────

export function getSessions() { return sessions; }
export function getActiveSessionId() { return activeSessionId; }

export function getActiveSession() {
  return sessions.find(s => s.id === activeSessionId) || null;
}

export function setSessions(list) { sessions = list; }
export function setActiveSessionId(id) { activeSessionId = id; }

export function addSessionToList(session) { sessions.unshift(session); }

export function removeSessionFromList(id) {
  sessions = sessions.filter(s => s.id !== id);
}

export function updateSessionInList(updated) {
  const idx = sessions.findIndex(s => s.id === updated.id);
  if (idx !== -1) sessions[idx] = { ...sessions[idx], ...updated };
}

// ── Annotation Accessors ────────────────────────────────────────────────────

export function getAnnotations() { return annotations; }

export function getFilteredAnnotations() {
  if (confidenceThreshold <= 0) return annotations;
  return annotations.filter(a => a.confidence >= confidenceThreshold);
}

export function getAnnotationTexts() {
  return annotations.map(a => a.text);
}

export function setAnnotations(list) {
  annotations = list.map(a => ({
    ...a,
    isFallback: !!a.is_fallback,
    createdAt: a.created_at,
  }));
  // Clear undo/redo on session switch
  undoStack = [];
  redoStack = [];
}

// ── Confidence Filter ───────────────────────────────────────────────────────

export function getConfidenceThreshold() { return confidenceThreshold; }

export function setConfidenceThreshold(value) {
  confidenceThreshold = Math.max(0, Math.min(100, value));
}

// ── Annotation Mutators ─────────────────────────────────────────────────────

export function addAnnotationLocal(annotation) {
  const item = {
    id: annotation.id || generateId(),
    text: annotation.text,
    session_id: annotation.session_id,
    sentiment: annotation.sentiment || 'neutral',
    intent: annotation.intent || 'feedback',
    confidence: annotation.confidence || 70,
    reasoning: annotation.reasoning || 'Auto-classified.',
    isFallback: !!annotation.is_fallback,
    createdAt: annotation.created_at || new Date().toISOString(),
  };
  annotations.unshift(item);

  // Push to undo stack (action = add)
  pushUndo({ type: 'add', item: { ...item }, index: 0 });

  const session = sessions.find(s => s.id === activeSessionId);
  if (session) session.annotation_count = (session.annotation_count || 0) + 1;

  return item;
}

export function toggleLabelLocal(id, type, value) {
  const item = annotations.find(a => a.id === id);
  if (!item) return null;

  const oldValue = item[type];
  pushUndo({ type: 'toggle', id, field: type, oldValue, newValue: value });

  item[type] = value;
  return item;
}

export function deleteAnnotationLocal(id) {
  const idx = annotations.findIndex(a => a.id === id);
  if (idx === -1) return null;

  const [deleted] = annotations.splice(idx, 1);
  pushUndo({ type: 'delete', item: { ...deleted }, index: idx });

  const session = sessions.find(s => s.id === activeSessionId);
  if (session && session.annotation_count > 0) session.annotation_count--;

  return deleted;
}

// ── Undo / Redo ─────────────────────────────────────────────────────────────

function pushUndo(action) {
  undoStack.push(action);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack = []; // New action clears redo
}

/**
 * Undo the last action.
 * @returns {{ type: string, item?: object } | null}
 */
export function undo() {
  if (!undoStack.length) return null;
  const action = undoStack.pop();

  switch (action.type) {
    case 'add': {
      // Undo an add = remove it
      const idx = annotations.findIndex(a => a.id === action.item.id);
      if (idx !== -1) annotations.splice(idx, 1);
      const s = sessions.find(s => s.id === activeSessionId);
      if (s && s.annotation_count > 0) s.annotation_count--;
      redoStack.push(action);
      return { type: 'removed', item: action.item };
    }
    case 'delete': {
      // Undo a delete = re-insert
      annotations.splice(Math.min(action.index, annotations.length), 0, action.item);
      const s = sessions.find(s => s.id === activeSessionId);
      if (s) s.annotation_count = (s.annotation_count || 0) + 1;
      redoStack.push(action);
      return { type: 'restored', item: action.item };
    }
    case 'toggle': {
      // Undo a label toggle = revert to old value
      const item = annotations.find(a => a.id === action.id);
      if (item) item[action.field] = action.oldValue;
      redoStack.push(action);
      return { type: 'toggled', id: action.id };
    }
  }
  return null;
}

/**
 * Redo the last undone action.
 * @returns {{ type: string, item?: object } | null}
 */
export function redo() {
  if (!redoStack.length) return null;
  const action = redoStack.pop();

  switch (action.type) {
    case 'add': {
      // Redo an add = re-insert
      annotations.splice(Math.min(action.index, annotations.length), 0, action.item);
      const s = sessions.find(s => s.id === activeSessionId);
      if (s) s.annotation_count = (s.annotation_count || 0) + 1;
      undoStack.push(action);
      return { type: 'restored', item: action.item };
    }
    case 'delete': {
      // Redo a delete = remove again
      const idx = annotations.findIndex(a => a.id === action.item.id);
      if (idx !== -1) annotations.splice(idx, 1);
      const s = sessions.find(s => s.id === activeSessionId);
      if (s && s.annotation_count > 0) s.annotation_count--;
      undoStack.push(action);
      return { type: 'removed', item: action.item };
    }
    case 'toggle': {
      // Redo a toggle = apply new value
      const item = annotations.find(a => a.id === action.id);
      if (item) item[action.field] = action.newValue;
      undoStack.push(action);
      return { type: 'toggled', id: action.id };
    }
  }
  return null;
}

export function canUndo() { return undoStack.length > 0; }
export function canRedo() { return redoStack.length > 0; }

// ── Reset ───────────────────────────────────────────────────────────────────

export function clearState() {
  sessions = [];
  activeSessionId = null;
  annotations = [];
  undoStack = [];
  redoStack = [];
  confidenceThreshold = 0;
}
