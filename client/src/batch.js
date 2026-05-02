/* ═══════════════════════════════════════════════════════════════════════════
   batch.js — Batch import (TXT + CSV file parsing)
   Phase 5: Task 5.2
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Parse a TXT file — one line = one sample text.
 * Filters out empty lines and comments (lines starting with #).
 * @param {string} content — Raw file content
 * @returns {string[]} — Array of text samples
 */
export function parseTXT(content) {
  return content
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length >= 5 && !line.startsWith('#'));
}

/**
 * Parse a CSV file — looks for a column named "text" (case-insensitive).
 * Falls back to first column if "text" not found.
 * @param {string} content — Raw CSV content
 * @returns {string[]} — Array of text samples
 */
export function parseCSV(content) {
  const lines = content.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return [];

  // Parse header
  const headers = parseCSVRow(lines[0]).map(h => h.toLowerCase().trim());
  let textIdx = headers.indexOf('text');
  if (textIdx === -1) textIdx = 0; // fallback to first column

  // Parse data rows
  const texts = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVRow(lines[i]);
    const text = (cols[textIdx] || '').trim();
    if (text.length >= 5) texts.push(text);
  }

  return texts;
}

/**
 * Parse a single CSV row, handling quoted fields.
 */
function parseCSVRow(row) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < row.length; i++) {
    const ch = row[i];
    if (ch === '"') {
      if (inQuotes && row[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

/**
 * Read a File object and return its text content.
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsText(file);
  });
}

/**
 * Detect file type and parse accordingly.
 * @param {File} file
 * @returns {Promise<string[]>}
 */
export async function parseImportFile(file) {
  const content = await readFileAsText(file);
  const name = file.name.toLowerCase();

  if (name.endsWith('.csv')) {
    return parseCSV(content);
  }

  // Default: treat as TXT (one line per sample)
  return parseTXT(content);
}
