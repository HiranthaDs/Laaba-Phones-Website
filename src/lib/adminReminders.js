import { CONFIG } from '../config';

export const REMINDER_KEY = 'laaba-admin-reminders';
export const REMINDER_TIMES = ['08:30', '08:50'];
export function reminderSlot(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(part => [part.type, part.value]));
  const time = `${parts.hour}:${parts.minute}`;
  return REMINDER_TIMES.includes(time) ? `${parts.year}-${parts.month}-${parts.day}-${time}` : null;
}
export function readReminderMode() {
  try { return localStorage.getItem(REMINDER_KEY) || 'off'; } catch { return 'off'; }
}
export function saveReminderMode(mode) {
  localStorage.setItem(REMINDER_KEY, mode);
}
export async function pushRequest(path, accessKey, data = {}) {
  const response = await fetch('/api/admin-push/' + path, {
    method: accessKey ? 'POST' : 'GET', cache: 'no-store',
    headers: accessKey ? { 'Content-Type': 'application/json' } : {},
    ...(accessKey ? { body: JSON.stringify({ ...(accessKey.startsWith('laaba_session_') ? { sessionToken: accessKey } : { accessKey }), spreadsheetId: CONFIG.spreadsheetId, ...data }) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  let result;
  try { result = await response.json(); } catch { throw new Error('Background reminders need to be connected on the server.'); }
  if (!response.ok || !result.ok) throw new Error(result.error || 'Reminders could not be updated. Try again.');
  return result;
}
export async function disablePush(accessKey) {
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return;
  // Unsubscribe on the device even if the server is temporarily offline.
  await subscription.unsubscribe();
  try { await pushRequest('unsubscribe', accessKey, { endpoint: subscription.endpoint }); } catch { /* Expired endpoints are also pruned by the sender. */ }
}
