/* ═══════════════════════════════════════════════════════════════════════════
   auth.js — Self-contained JWT authentication (no Supabase required)
   Calls backend /api/auth/register, /api/auth/login, /api/auth/me
   ═══════════════════════════════════════════════════════════════════════════ */

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const TOKEN_KEY = 'tagforge_token';
const USER_KEY = 'tagforge_user';

let currentToken = null;
let currentUser = null;

/**
 * Initialize auth — restore session from localStorage.
 * Returns true if a valid session was restored.
 */
export async function initAuth() {
  const savedToken = localStorage.getItem(TOKEN_KEY);
  const savedUser = localStorage.getItem(USER_KEY);

  if (!savedToken || !savedUser) return false;

  // Verify the stored token is still valid
  try {
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { 'Authorization': `Bearer ${savedToken}` },
    });

    if (res.ok) {
      const data = await res.json();
      currentToken = savedToken;
      currentUser = data.user;
      return true;
    } else {
      // Token expired or invalid — clear stored data
      clearStoredAuth();
      return false;
    }
  } catch (err) {
    // Server unreachable — still try to use the stored session
    // (will fail on API calls, but better UX than forcing re-login)
    console.warn('Could not verify token with server:', err.message);
    currentToken = savedToken;
    try { currentUser = JSON.parse(savedUser); } catch { currentUser = null; }
    return !!currentUser;
  }
}

/**
 * Register a new account.
 * @returns {{ token: string, user: { id: string, email: string } }}
 */
export async function register(email, password) {
  const res = await fetch(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || data.details?.[0]?.message || 'Registration failed');
  }

  saveAuth(data.token, data.user);
  return data;
}

/**
 * Sign in with email + password.
 * @returns {{ token: string, user: { id: string, email: string } }}
 */
export async function login(email, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || data.details?.[0]?.message || 'Login failed');
  }

  saveAuth(data.token, data.user);
  return data;
}

/**
 * Sign out — clear stored credentials.
 */
export function logout() {
  clearStoredAuth();
}

/**
 * Get the current JWT access token for API calls.
 */
export function getAccessToken() {
  return currentToken;
}

/**
 * Get the current user's email.
 */
export function getUserEmail() {
  return currentUser?.email || null;
}

/**
 * Check if user is currently authenticated.
 */
export function isAuthenticated() {
  return !!currentToken && !!currentUser;
}

// ── Internal Helpers ────────────────────────────────────────────────────────

function saveAuth(token, user) {
  currentToken = token;
  currentUser = user;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearStoredAuth() {
  currentToken = null;
  currentUser = null;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
