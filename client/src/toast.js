/* ═══════════════════════════════════════════════════════════════════════════
   toast.js — Notification toast system
   Fixes: ISSUE-12 (silent API failures)
   ═══════════════════════════════════════════════════════════════════════════ */

const ICONS = {
  success: '✓',
  warning: '⚠',
  error: '✕',
};

/**
 * Shows a toast notification.
 * @param {'success'|'warning'|'error'} type
 * @param {string} message
 * @param {number} duration — ms before auto-dismiss (default 4000)
 */
export function showToast(type, message, duration = 4000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.setAttribute('role', 'alert');
  toast.innerHTML = `<span>${ICONS[type] || ''}</span> ${message}`;

  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    toast.addEventListener('animationend', () => toast.remove());
  }, duration);
}
