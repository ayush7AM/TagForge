/* ═══════════════════════════════════════════════════════════════════════════
   utils.js — Utility functions (escapeHtml, UUID, validators)
   Fixes: ISSUE-16 (XSS), ISSUE-17 (UUID), ISSUE-06 (validation)
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Escapes HTML entities to prevent XSS.
 * Covers: & < > " ' `
 */
export function escapeHtml(str) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;',
  };
  return str.replace(/[&<>"'`]/g, ch => map[ch]);
}

/**
 * Generates a UUID v4 using the crypto API.
 */
export function generateId() {
  return crypto.randomUUID();
}

/**
 * Validates text input for annotation.
 * Returns { valid: boolean, error?: string }
 */
export function validateText(text, existingTexts = []) {
  const trimmed = text.trim();

  if (!trimmed) {
    return { valid: false, error: 'Please enter some text to annotate.' };
  }
  if (trimmed.length < 5) {
    return { valid: false, error: 'Text must be at least 5 characters long.' };
  }
  if (trimmed.length > 2000) {
    return { valid: false, error: 'Text must be under 2,000 characters.' };
  }
  if (existingTexts.includes(trimmed)) {
    return { valid: false, error: 'This text has already been annotated. Add a different one.' };
  }

  return { valid: true };
}

/**
 * Formats a number with comma separators.
 */
export function formatNumber(n) {
  return n.toLocaleString();
}
