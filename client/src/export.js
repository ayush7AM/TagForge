/* ═══════════════════════════════════════════════════════════════════════════
   export.js — JSON + CSV export with metadata envelope
   Fixes: ISSUE-07 (export missing metadata)
   ═══════════════════════════════════════════════════════════════════════════ */

import { getAnnotations } from './state.js';
import { generateId } from './utils.js';

/**
 * Export the annotated dataset as JSON with metadata envelope.
 * Triggers a file download.
 */
export function exportJSON() {
  const annotations = getAnnotations();
  if (!annotations.length) return false;

  const envelope = {
    session_id: generateId(),
    exported_at: new Date().toISOString(),
    model: 'google/gemini-2.5-flash-lite',
    total_annotations: annotations.length,
    annotations: annotations.map(a => ({
      id: a.id,
      text: a.text,
      sentiment: a.sentiment,
      intent: a.intent,
      confidence: a.confidence,
      reasoning: a.reasoning,
      is_fallback: a.isFallback || false,
      created_at: a.createdAt,
    })),
  };

  downloadFile(
    JSON.stringify(envelope, null, 2),
    'tagforge_dataset.json',
    'application/json'
  );

  return true;
}

/**
 * Export the annotated dataset as CSV.
 * Triggers a file download.
 */
export function exportCSV() {
  const annotations = getAnnotations();
  if (!annotations.length) return false;

  const headers = ['id', 'text', 'sentiment', 'intent', 'confidence', 'reasoning', 'is_fallback', 'created_at'];

  const rows = annotations.map(a => [
    a.id,
    csvEscape(a.text),
    a.sentiment,
    a.intent,
    a.confidence,
    csvEscape(a.reasoning),
    a.isFallback || false,
    a.createdAt,
  ]);

  const csv = [
    headers.join(','),
    ...rows.map(r => r.join(',')),
  ].join('\n');

  downloadFile(csv, 'tagforge_dataset.csv', 'text/csv');
  return true;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function csvEscape(str) {
  if (!str) return '""';
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}
