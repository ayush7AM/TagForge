/* ═══════════════════════════════════════════════════════════════════════════
   render.js — DOM rendering with targeted updates
   Phase 5: Supports confidence filter
   ═══════════════════════════════════════════════════════════════════════════ */

import { getAnnotations, getFilteredAnnotations, SENTIMENT_TAGS, INTENT_TAGS } from './state.js';

let listEl, emptyEl, totalEl, sentimentEl, intentEl;

export function initRender() {
  listEl = document.getElementById('annotationList');
  emptyEl = document.getElementById('emptyState');
  totalEl = document.getElementById('totalCount');
  sentimentEl = document.getElementById('sentimentStats');
  intentEl = document.getElementById('intentStats');
}

// ── Annotation List ─────────────────────────────────────────────────────────

export function renderList() {
  const filtered = getFilteredAnnotations();

  if (!filtered.length) {
    emptyEl.style.display = 'block';
    listEl.innerHTML = '';
    return;
  }
  emptyEl.style.display = 'none';

  listEl.innerHTML = '';
  filtered.forEach(a => {
    listEl.appendChild(createAnnotationNode(a));
  });
}

export function updateAnnotationNode(id) {
  const filtered = getFilteredAnnotations();
  const a = filtered.find(x => x.id === id);
  if (!a) return;

  const existing = document.getElementById(`ann-${id}`);
  if (!existing) return;

  const newNode = createAnnotationNode(a);
  existing.replaceWith(newNode);
}

export function removeAnnotationNode(id) {
  const el = document.getElementById(`ann-${id}`);
  if (el) {
    el.style.transition = 'opacity 0.2s, transform 0.2s';
    el.style.opacity = '0';
    el.style.transform = 'translateX(-20px)';
    setTimeout(() => el.remove(), 200);
  }

  const filtered = getFilteredAnnotations();
  if (!filtered.length) {
    setTimeout(() => { emptyEl.style.display = 'block'; }, 220);
  }
}

export function prependAnnotationNode(item) {
  emptyEl.style.display = 'none';
  const node = createAnnotationNode(item);
  listEl.prepend(node);
}

// ── Internal DOM Builder ────────────────────────────────────────────────────

function createAnnotationNode(a) {
  const li = document.createElement('li');
  li.className = 'annotation-item';
  li.id = `ann-${a.id}`;

  // Header
  const header = document.createElement('div');
  header.className = 'ai-header';

  const indexSpan = document.createElement('span');
  indexSpan.className = 'ai-index';

  const reasonEm = document.createElement('em');
  reasonEm.style.cssText = 'font-style:normal;color:var(--ink)';
  reasonEm.textContent = a.reasoning;
  indexSpan.textContent = `${a.confidence}% confidence · `;
  indexSpan.appendChild(reasonEm);

  if (a.isFallback) {
    const badge = document.createElement('span');
    badge.className = 'ai-fallback-badge';
    badge.textContent = '⚠ FALLBACK';
    indexSpan.appendChild(badge);
  }

  const deleteBtn = document.createElement('button');
  deleteBtn.className = 'delete-btn';
  deleteBtn.setAttribute('aria-label', 'Delete annotation');
  deleteBtn.setAttribute('data-id', a.id);
  deleteBtn.textContent = '✕';

  header.appendChild(indexSpan);
  header.appendChild(deleteBtn);

  // Text body (XSS safe via textContent)
  const textDiv = document.createElement('div');
  textDiv.className = 'ai-text';
  textDiv.textContent = a.text;

  // Labels
  const labelsDiv = document.createElement('div');
  labelsDiv.className = 'ai-labels';

  const sentTitle = document.createElement('span');
  sentTitle.className = 'ai-labels-title';
  sentTitle.textContent = 'SENTIMENT';
  labelsDiv.appendChild(sentTitle);

  SENTIMENT_TAGS.forEach(t => labelsDiv.appendChild(createTag(a, 'sentiment', t)));

  const divider = document.createElement('span');
  divider.className = 'ai-labels-divider';
  labelsDiv.appendChild(divider);

  const intTitle = document.createElement('span');
  intTitle.className = 'ai-labels-title';
  intTitle.textContent = 'INTENT';
  labelsDiv.appendChild(intTitle);

  INTENT_TAGS.forEach(t => labelsDiv.appendChild(createTag(a, 'intent', t)));

  li.appendChild(header);
  li.appendChild(textDiv);
  li.appendChild(labelsDiv);

  return li;
}

function createTag(annotation, type, tagDef) {
  const isActive = annotation[type] === tagDef.key;
  const span = document.createElement('span');
  span.className = `tag ${isActive ? 'active' : ''}`;
  span.setAttribute('role', 'button');
  span.setAttribute('tabindex', '0');
  span.setAttribute('aria-pressed', String(isActive));
  span.setAttribute('aria-label', `${tagDef.label} ${type}`);
  span.setAttribute('data-id', annotation.id);
  span.setAttribute('data-type', type);
  span.setAttribute('data-key', tagDef.key);

  if (isActive) {
    span.style.background = tagDef.bg;
    span.style.color = tagDef.color;
    span.style.borderColor = tagDef.color;
  } else {
    span.style.background = 'transparent';
    span.style.color = 'var(--muted)';
    span.style.borderColor = 'var(--border)';
  }

  if (isActive) {
    const check = document.createElement('span');
    check.className = 'tag-check';
    check.textContent = '✓';
    span.appendChild(check);
  }

  span.appendChild(document.createTextNode(tagDef.label));
  return span;
}

// ── Stats ───────────────────────────────────────────────────────────────────

export function updateStats() {
  const annotations = getAnnotations(); // Use unfiltered for stats
  totalEl.textContent = annotations.length;
  const total = annotations.length || 1;

  const sentCounts = {};
  SENTIMENT_TAGS.forEach(t => sentCounts[t.key] = 0);
  annotations.forEach(a => sentCounts[a.sentiment] = (sentCounts[a.sentiment] || 0) + 1);

  sentimentEl.innerHTML = SENTIMENT_TAGS.map(t => `
    <div class="stat-row">
      <div class="stat-name"><span style="color:${t.color}">●</span>${t.label}</div>
      <div class="stat-bar-wrap"><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${(sentCounts[t.key] / total * 100).toFixed(0)}%;background:${t.color}"></div></div></div>
      <div class="stat-count">${sentCounts[t.key]}</div>
    </div>`).join('');

  const intCounts = {};
  INTENT_TAGS.forEach(t => intCounts[t.key] = 0);
  annotations.forEach(a => intCounts[a.intent] = (intCounts[a.intent] || 0) + 1);

  intentEl.innerHTML = INTENT_TAGS.map(t => `
    <div class="stat-row">
      <div class="stat-name"><span style="color:${t.color}">●</span>${t.label}</div>
      <div class="stat-bar-wrap"><div class="stat-bar-bg"><div class="stat-bar-fill" style="width:${(intCounts[t.key] / total * 100).toFixed(0)}%;background:${t.color}"></div></div></div>
      <div class="stat-count">${intCounts[t.key]}</div>
    </div>`).join('');
}
