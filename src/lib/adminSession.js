import { CONFIG } from '../config';

const KEY = 'laaba-admin-device-' + CONFIG.spreadsheetId;
export function readAdminSession() {
  try {
    // Retire the old tab-stored password on the first visit.
    sessionStorage.removeItem('laaba-admin-access-key');
    sessionStorage.removeItem('laaba-admin-authenticated');
    const value = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null');
    if (value?.token?.startsWith('laaba_session_') && value.expiresAt > Date.now()) return value;
    clearAdminSession();
  } catch { /* Storage may be disabled; signing in still works in memory. */ }
  return null;
}
export function storeAdminSession(result, remember) {
  clearAdminSession();
  if (!result.sessionToken) return false;
  try {
    (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify({ token: result.sessionToken, expiresAt: result.expiresAt, remember }));
    return true;
  } catch { return false; }
}
export function clearAdminSession() {
  for (const storage of ['localStorage', 'sessionStorage']) {
    try { window[storage].removeItem(KEY); } catch { /* Continue with memory-only access. */ }
  }
}
