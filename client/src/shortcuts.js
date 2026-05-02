/* ═══════════════════════════════════════════════════════════════════════════
   shortcuts.js — Keyboard shortcut bindings
   Phase 5: Added redo shortcut
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Register global keyboard shortcuts.
 * @param {Object} handlers — { add, exportJson, undo, redo }
 */
export function initShortcuts(handlers) {
  document.addEventListener('keydown', (e) => {
    const isMod = e.ctrlKey || e.metaKey;

    // Ctrl/Cmd + Enter → Add & Auto-Label
    if (isMod && e.key === 'Enter') {
      e.preventDefault();
      handlers.add?.();
      return;
    }

    // Ctrl/Cmd + E → Export JSON
    if (isMod && e.key === 'e') {
      e.preventDefault();
      handlers.exportJson?.();
      return;
    }

    // Ctrl/Cmd + Shift + Z → Redo
    if (isMod && e.shiftKey && e.key === 'z') {
      e.preventDefault();
      handlers.redo?.();
      return;
    }

    // Ctrl/Cmd + Z → Undo
    if (isMod && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      handlers.undo?.();
      return;
    }
  });
}
