/* ═══════════════════════════════════════════════════════════════════════════
   main.js — TagForge Application Entry Point
   Phase 5: Batch import, undo/redo, confidence filter
   ═══════════════════════════════════════════════════════════════════════════ */

import { initAuth, login, register, logout, getUserEmail } from './auth.js';
import {
  getSessions, getActiveSessionId, setSessions, setActiveSessionId,
  addSessionToList, removeSessionFromList,
  getAnnotations, getAnnotationTexts, setAnnotations, getFilteredAnnotations,
  addAnnotationLocal, toggleLabelLocal, deleteAnnotationLocal,
  undo, redo, canUndo, canRedo,
  setConfidenceThreshold, getConfidenceThreshold,
  clearState, SAMPLES
} from './state.js';
import { initRender, renderList, updateStats, updateAnnotationNode, removeAnnotationNode, prependAnnotationNode } from './render.js';
import {
  annotateText, listSessions, getSession, createSession, deleteSession,
  createAnnotation, updateAnnotation, deleteAnnotationAPI
} from './api.js';
import { exportJSON, exportCSV } from './export.js';
import { showToast } from './toast.js';
import { initShortcuts } from './shortcuts.js';
import { validateText } from './utils.js';
import { parseImportFile } from './batch.js';

// ── DOM References ──────────────────────────────────────────────────────────

const authOverlay   = document.getElementById('authOverlay');
const appContainer  = document.getElementById('appContainer');
const authForm      = document.getElementById('authForm');
const authEmail     = document.getElementById('authEmail');
const authPassword  = document.getElementById('authPassword');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authError     = document.getElementById('authError');
const authToggleBtn = document.getElementById('authToggleBtn');
const authToggleText= document.getElementById('authToggleText');

const textInput      = document.getElementById('textInput');
const charCounter    = document.getElementById('charCounter');
const addBtn         = document.getElementById('addBtn');
const themeToggle    = document.getElementById('themeToggle');
const logoutBtn      = document.getElementById('logoutBtn');
const userEmailEl    = document.getElementById('userEmail');
const exportJsonBtn  = document.getElementById('exportJsonBtn');
const exportCsvBtn   = document.getElementById('exportCsvBtn');
const sessionListEl  = document.getElementById('sessionList');
const newSessionBtn  = document.getElementById('newSessionBtn');
const batchFileInput = document.getElementById('batchFileInput');
const batchOverlay   = document.getElementById('batchOverlay');
const batchStatus    = document.getElementById('batchStatus');
const batchProgressBar = document.getElementById('batchProgressBar');
const batchCount     = document.getElementById('batchCount');
const batchCancelBtn = document.getElementById('batchCancelBtn');
const confidenceSlider = document.getElementById('confidenceSlider');
const confidenceValue  = document.getElementById('confidenceValue');

let isRegistering = false;
let batchCancelled = false;

// ── Boot ────────────────────────────────────────────────────────────────────

async function boot() {
  initRender();

  const hasSession = await initAuth();
  if (hasSession) {
    showApp(getUserEmail());
    await loadSessions();
    showToast('success', 'Welcome back!');
  } else {
    showAuth();
  }

  wireEvents();
  initShortcuts({ add: handleAddAnnotation, exportJson: handleExportJSON, undo: handleUndo, redo: handleRedo });
  initTheme();
}

// ── Auth UI ─────────────────────────────────────────────────────────────────

function showAuth() {
  authOverlay.classList.remove('hidden');
  appContainer.style.display = 'none';
}

function showApp(email) {
  authOverlay.classList.add('hidden');
  appContainer.style.display = 'block';
  userEmailEl.textContent = email || '';
}

function showAuthError(msg) { authError.textContent = msg; authError.style.display = 'block'; }
function clearAuthError() { authError.style.display = 'none'; }

// ── Sessions ────────────────────────────────────────────────────────────────

async function loadSessions() {
  try {
    const list = await listSessions();
    setSessions(list);
    renderSessionList();
    if (list.length > 0) {
      await switchSession(list[0].id);
    } else {
      await handleNewSession('My First Session');
    }
  } catch (err) {
    console.error('Failed to load sessions:', err);
    showToast('error', 'Failed to load sessions.');
  }
}

async function switchSession(sessionId) {
  try {
    const data = await getSession(sessionId);
    setActiveSessionId(sessionId);
    setAnnotations(data.annotations || []);
    renderSessionList();
    renderList();
    updateStats();
    textInput.focus();
  } catch (err) {
    showToast('error', 'Failed to load session.');
  }
}

function renderSessionList() {
  const sessions = getSessions();
  const activeId = getActiveSessionId();

  if (!sessions.length) {
    sessionListEl.innerHTML = '<div class="session-empty">No sessions yet</div>';
    return;
  }

  sessionListEl.innerHTML = sessions.map(s => `
    <div class="session-item ${s.id === activeId ? 'active' : ''}" data-session-id="${s.id}">
      <span class="session-name" title="${esc(s.name)}">${esc(s.name)}</span>
      <span class="session-count">${s.annotation_count || 0}</span>
      <button class="session-delete" data-delete-session="${s.id}" aria-label="Delete session" title="Delete session">✕</button>
    </div>
  `).join('');
}

function esc(s) { return s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

async function handleNewSession(defaultName) {
  const name = defaultName || prompt('Session name:');
  if (!name?.trim()) return;
  try {
    const session = await createSession(name.trim());
    addSessionToList(session);
    await switchSession(session.id);
    showToast('success', `Session "${session.name}" created.`);
  } catch (err) { showToast('error', err.message); }
}

async function handleDeleteSession(sessionId) {
  const sessions = getSessions();
  if (sessions.length <= 1) { showToast('warning', 'Need at least one session.'); return; }
  if (!confirm('Delete this session and all its annotations?')) return;
  try {
    await deleteSession(sessionId);
    removeSessionFromList(sessionId);
    const remaining = getSessions();
    if (remaining.length) await switchSession(remaining[0].id);
    showToast('success', 'Session deleted.');
  } catch (err) { showToast('error', err.message); }
}

// ── Event Wiring ────────────────────────────────────────────────────────────

function wireEvents() {
  authForm.addEventListener('submit', handleAuthSubmit);
  authToggleBtn.addEventListener('click', () => {
    isRegistering = !isRegistering;
    authToggleBtn.textContent = isRegistering ? 'Sign In' : 'Register';
    authToggleText.textContent = isRegistering ? 'Already have an account?' : "Don't have an account?";
    authSubmitBtn.querySelector('.bt').textContent = isRegistering ? 'Register' : 'Sign In';
    clearAuthError();
  });

  addBtn.addEventListener('click', handleAddAnnotation);
  logoutBtn.addEventListener('click', () => { logout(); clearState(); showAuth(); showToast('success', 'Logged out.'); });
  textInput.addEventListener('input', updateCharCounter);

  // Samples
  document.querySelectorAll('.sample-pill').forEach(pill => {
    const handler = () => { textInput.value = SAMPLES[parseInt(pill.dataset.sample)]; updateCharCounter(); textInput.focus(); };
    pill.addEventListener('click', handler);
    pill.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handler(); } });
  });

  // Annotation list
  document.getElementById('annotationList').addEventListener('click', handleAnnotationClick);
  document.getElementById('annotationList').addEventListener('keydown', handleAnnotationKeydown);

  // Sessions
  sessionListEl.addEventListener('click', handleSessionClick);
  newSessionBtn.addEventListener('click', () => handleNewSession());

  // Batch import
  batchFileInput.addEventListener('change', handleBatchImport);
  batchCancelBtn.addEventListener('click', () => { batchCancelled = true; });

  // Confidence filter
  confidenceSlider.addEventListener('input', handleConfidenceChange);

  // Export
  exportJsonBtn.addEventListener('click', handleExportJSON);
  exportCsvBtn.addEventListener('click', handleExportCSV);

  // Theme
  themeToggle.addEventListener('click', toggleTheme);
}

// ── Auth Handler ────────────────────────────────────────────────────────────

async function handleAuthSubmit(e) {
  e.preventDefault();
  clearAuthError();
  const email = authEmail.value.trim();
  const password = authPassword.value;
  if (!email || !password) { showAuthError('Please fill in both fields.'); return; }

  authSubmitBtn.disabled = true;
  authSubmitBtn.classList.add('loading');

  try {
    if (isRegistering) {
      await register(email, password);
      showToast('success', 'Account created!');
    } else {
      await login(email, password);
      showToast('success', 'Welcome back!');
    }
    showApp(getUserEmail());
    await loadSessions();
  } catch (err) {
    showAuthError(err.message || 'Authentication failed.');
  } finally {
    authSubmitBtn.disabled = false;
    authSubmitBtn.classList.remove('loading');
  }
}

// ── Add Annotation ──────────────────────────────────────────────────────────

async function handleAddAnnotation() {
  const text = textInput.value.trim();
  const activeId = getActiveSessionId();
  if (!activeId) { showToast('warning', 'Select or create a session first.'); return; }

  const validation = validateText(text, getAnnotationTexts());
  if (!validation.valid) { showToast('warning', validation.error); return; }

  addBtn.disabled = true;
  addBtn.classList.add('loading');

  let labels, isFallback = false;
  try {
    labels = await annotateText(text);
  } catch (err) {
    showToast('error', `AI failed: ${err.message}. Using fallback.`);
    labels = { sentiment: 'neutral', intent: 'feedback', confidence: 0, reasoning: 'Fallback — AI unavailable.' };
    isFallback = true;
  }

  try {
    const saved = await createAnnotation(activeId, {
      text, sentiment: labels.sentiment, intent: labels.intent,
      confidence: labels.confidence, reasoning: labels.reasoning, is_fallback: isFallback,
    });
    const item = addAnnotationLocal(saved);
    prependAnnotationNode(item);
    updateStats();
    renderSessionList();
    textInput.value = '';
    updateCharCounter();
    textInput.focus();
    if (!isFallback) showToast('success', `Labeled: ${labels.sentiment} / ${labels.intent} (${labels.confidence}%)`);
  } catch (err) {
    showToast('error', `Failed to save: ${err.message}`);
  }

  addBtn.disabled = false;
  addBtn.classList.remove('loading');
}

// ── Batch Import ────────────────────────────────────────────────────────────

async function handleBatchImport(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  const activeId = getActiveSessionId();
  if (!activeId) { showToast('warning', 'Select a session first.'); return; }

  let texts;
  try {
    texts = await parseImportFile(file);
  } catch (err) {
    showToast('error', `Failed to read file: ${err.message}`);
    batchFileInput.value = '';
    return;
  }

  if (!texts.length) {
    showToast('warning', 'No valid text found in file (min 5 chars per line).');
    batchFileInput.value = '';
    return;
  }

  // Filter duplicates
  const existing = new Set(getAnnotationTexts());
  texts = texts.filter(t => !existing.has(t));

  if (!texts.length) {
    showToast('warning', 'All texts already exist in this session.');
    batchFileInput.value = '';
    return;
  }

  // Show progress overlay
  batchCancelled = false;
  batchOverlay.classList.remove('hidden');
  batchStatus.textContent = `Processing ${texts.length} texts...`;
  batchProgressBar.style.width = '0%';
  batchCount.textContent = `0 / ${texts.length}`;

  let completed = 0;

  for (const text of texts) {
    if (batchCancelled) {
      showToast('warning', `Batch cancelled. ${completed} of ${texts.length} processed.`);
      break;
    }

    let labels, isFallback = false;
    try {
      labels = await annotateText(text);
    } catch {
      labels = { sentiment: 'neutral', intent: 'feedback', confidence: 0, reasoning: 'Fallback — AI unavailable.' };
      isFallback = true;
    }

    try {
      const saved = await createAnnotation(activeId, {
        text, sentiment: labels.sentiment, intent: labels.intent,
        confidence: labels.confidence, reasoning: labels.reasoning, is_fallback: isFallback,
      });
      addAnnotationLocal(saved);
    } catch { /* skip on DB error */ }

    completed++;
    const pct = ((completed / texts.length) * 100).toFixed(0);
    batchProgressBar.style.width = `${pct}%`;
    batchCount.textContent = `${completed} / ${texts.length}`;
    batchStatus.textContent = `Annotating... (${pct}%)`;

    // Rate safety — 1s between requests
    if (completed < texts.length && !batchCancelled) {
      await new Promise(r => setTimeout(r, 1000));
    }
  }

  // Done
  batchOverlay.classList.add('hidden');
  renderList();
  updateStats();
  renderSessionList();
  if (!batchCancelled) showToast('success', `Batch complete! ${completed} annotations added.`);
  batchFileInput.value = '';
}

// ── Annotation Clicks ───────────────────────────────────────────────────────

async function handleAnnotationClick(e) {
  const tag = e.target.closest('.tag');
  if (tag) {
    const { id, type, key } = tag.dataset;
    toggleLabelLocal(id, type, key);
    updateAnnotationNode(id);
    updateStats();
    updateAnnotation(id, { [type]: key }).catch(err => console.warn('DB update failed:', err));
    return;
  }

  const del = e.target.closest('.delete-btn');
  if (del) {
    const id = del.dataset.id;
    deleteAnnotationLocal(id);
    removeAnnotationNode(id);
    updateStats();
    renderSessionList();
    showToast('warning', 'Deleted. Ctrl+Z to undo.');
    deleteAnnotationAPI(id).catch(err => console.warn('DB delete failed:', err));
    return;
  }
}

function handleAnnotationKeydown(e) {
  if (e.key === 'Enter' || e.key === ' ') {
    const el = e.target.closest('.tag') || e.target.closest('.delete-btn');
    if (el) { e.preventDefault(); el.click(); }
  }
}

// ── Session Clicks ──────────────────────────────────────────────────────────

async function handleSessionClick(e) {
  const delBtn = e.target.closest('[data-delete-session]');
  if (delBtn) { e.stopPropagation(); await handleDeleteSession(delBtn.dataset.deleteSession); return; }

  const item = e.target.closest('.session-item');
  if (item && item.dataset.sessionId !== getActiveSessionId()) {
    await switchSession(item.dataset.sessionId);
  }
}

// ── Confidence Filter ───────────────────────────────────────────────────────

function handleConfidenceChange() {
  const val = parseInt(confidenceSlider.value);
  setConfidenceThreshold(val);
  confidenceValue.textContent = `${val}%`;
  renderList();
}

// ── Undo / Redo ─────────────────────────────────────────────────────────────

function handleUndo() {
  if (!canUndo()) { showToast('warning', 'Nothing to undo.'); return; }
  const result = undo();
  if (!result) return;

  if (result.type === 'restored') {
    // Re-add to DB
    const activeId = getActiveSessionId();
    if (activeId) {
      createAnnotation(activeId, {
        id: result.item.id, text: result.item.text,
        sentiment: result.item.sentiment, intent: result.item.intent,
        confidence: result.item.confidence, reasoning: result.item.reasoning,
        is_fallback: result.item.isFallback,
      }).catch(err => console.warn('DB re-add failed:', err));
    }
  } else if (result.type === 'removed') {
    deleteAnnotationAPI(result.item.id).catch(err => console.warn('DB delete failed:', err));
  } else if (result.type === 'toggled') {
    const anno = getAnnotations().find(a => a.id === result.id);
    if (anno) updateAnnotation(result.id, { sentiment: anno.sentiment, intent: anno.intent })
      .catch(err => console.warn('DB update failed:', err));
  }

  renderList();
  updateStats();
  renderSessionList();
  showToast('success', 'Undone.');
}

function handleRedo() {
  if (!canRedo()) { showToast('warning', 'Nothing to redo.'); return; }
  const result = redo();
  if (!result) return;

  if (result.type === 'restored') {
    const activeId = getActiveSessionId();
    if (activeId) {
      createAnnotation(activeId, {
        id: result.item.id, text: result.item.text,
        sentiment: result.item.sentiment, intent: result.item.intent,
        confidence: result.item.confidence, reasoning: result.item.reasoning,
        is_fallback: result.item.isFallback,
      }).catch(err => console.warn('DB re-add failed:', err));
    }
  } else if (result.type === 'removed') {
    deleteAnnotationAPI(result.item.id).catch(err => console.warn('DB delete failed:', err));
  } else if (result.type === 'toggled') {
    const anno = getAnnotations().find(a => a.id === result.id);
    if (anno) updateAnnotation(result.id, { sentiment: anno.sentiment, intent: anno.intent })
      .catch(err => console.warn('DB update failed:', err));
  }

  renderList();
  updateStats();
  renderSessionList();
  showToast('success', 'Redone.');
}

// ── Export ───────────────────────────────────────────────────────────────────

function handleExportJSON() {
  if (exportJSON()) showToast('success', 'Exported as JSON.');
  else showToast('warning', 'No annotations to export.');
}

function handleExportCSV() {
  if (exportCSV()) showToast('success', 'Exported as CSV.');
  else showToast('warning', 'No annotations to export.');
}

// ── Character Counter ───────────────────────────────────────────────────────

function updateCharCounter() {
  const len = textInput.value.length;
  charCounter.textContent = `${len.toLocaleString()} / 2,000`;
  charCounter.classList.remove('near-limit', 'at-limit');
  if (len >= 2000) charCounter.classList.add('at-limit');
  else if (len >= 1800) charCounter.classList.add('near-limit');
}

// ── Theme ───────────────────────────────────────────────────────────────────

function initTheme() {
  const saved = localStorage.getItem('tagforge_theme');
  if (saved === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeToggle.textContent = '☀️';
  }
}

function toggleTheme() {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (isDark) {
    document.documentElement.removeAttribute('data-theme');
    themeToggle.textContent = '🌙';
    localStorage.setItem('tagforge_theme', 'light');
  } else {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeToggle.textContent = '☀️';
    localStorage.setItem('tagforge_theme', 'dark');
  }
}

// ── Initialize ──────────────────────────────────────────────────────────────
boot();
