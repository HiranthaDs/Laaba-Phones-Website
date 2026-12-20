import { buildPushPayload } from '@block65/webcrypto-web-push';

const PREFIX = '/api/admin-push/';
const SHEET = '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8';
const TTL_DAYS = 90;
const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const configured = env => Boolean(env.ADMIN_PUSH && env.ADMIN_API_URL && env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);

export function validSubscription(subscription) {
  try {
    const url = new URL(subscription.endpoint);
    const allowed = url.hostname === 'fcm.googleapis.com' || url.hostname === 'updates.push.services.mozilla.com' || url.hostname.endsWith('.notify.windows.com') || url.hostname === 'web.push.apple.com' || url.hostname.endsWith('.push.apple.com');
    return allowed && url.protocol === 'https:' && !url.username && !url.password && (!url.port || url.port === '443') && subscription.endpoint.length < 2048 && /^[A-Za-z0-9_-]{87}$/.test(subscription.keys.p256dh) && /^[A-Za-z0-9_-]{22}$/.test(subscription.keys.auth);
  } catch { return false; }
}
async function subscriptionKey(endpoint) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return 'device:' + [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
async function authenticate(body, env) {
  if (body.spreadsheetId !== SHEET || typeof body.sessionToken !== 'string' || !body.sessionToken.startsWith('laaba_session_') || body.sessionToken.length > 200) return false;
  const response = await fetch(env.ADMIN_API_URL, {
    method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'authenticate', spreadsheetId: SHEET, sessionToken: body.sessionToken }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  return response.ok && result.ok === true && result.authenticated === true && result.spreadsheetId === SHEET;
}

export async function handlePush(request, env) {
  const url = new URL(request.url);
  const action = url.pathname.slice(PREFIX.length);
  if (action === 'config' && request.method === 'GET') return json({ ok: true, configured: configured(env), publicKey: configured(env) ? env.VAPID_PUBLIC_KEY : null });
  if (!['subscribe', 'unsubscribe'].includes(action)) return json({ ok: false, error: 'Unknown reminder action.' }, 404);
  if (request.method !== 'POST') return json({ ok: false, error: 'Use POST.' }, 405);
  if (request.headers.get('Origin') !== url.origin) return json({ ok: false, error: 'Open reminders from the shop workspace.' }, 403);
  if (!configured(env)) return json({ ok: false, error: 'Background reminders need server setup.' }, 503);
  if (Number(request.headers.get('Content-Length')) > 8192) return json({ ok: false, error: 'Request too large.' }, 413);
  try {
    const text = await request.text();
    if (text.length > 8192) return json({ ok: false, error: 'Request too large.' }, 413);
    const body = JSON.parse(text);
    if (!await authenticate(body, env)) return json({ ok: false, error: 'Sign in on this device before enabling reminders. The updated Apps Script must be deployed.' }, 401);
    if (action === 'unsubscribe') {
      if (typeof body.endpoint !== 'string' || body.endpoint.length > 2048) return json({ ok: false, error: 'Invalid device.' }, 400);
      await env.ADMIN_PUSH.delete(await subscriptionKey(body.endpoint));
      return json({ ok: true });
    }
    if (!validSubscription(body.subscription)) return json({ ok: false, error: 'This notification service is not supported. Try Safari, Chrome, Firefox or Edge.' }, 400);
    const key = await subscriptionKey(body.subscription.endpoint);
    const existing = await env.ADMIN_PUSH.get(key, 'json');
    await env.ADMIN_PUSH.put(key, JSON.stringify({ subscription: body.subscription, expiresAt: Date.now() + TTL_DAYS * 86400000, lastSlot: existing?.lastSlot || null }), { expirationTtl: TTL_DAYS * 86400 });
    return json({ ok: true });
  } catch { return json({ ok: false, error: 'The reminder service could not connect. Please try again.' }, 502); }
}

export function scheduledReminder(timestamp) {
  const date = new Date(timestamp);
  const minutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  if (![180, 200].includes(minutes)) return null;
  const time = minutes === 180 ? '8:30' : '8:50';
  return { title: `${time} AM · Laaba morning check`, body: minutes === 180 ? 'Start the day: check stock, update prices and add today’s offers.' : 'One final check: are today’s prices, offers and stock ready?', tag: date.toISOString().slice(0, 10) + '-' + time, url: '/admin-key.html' };
}

export async function sendReminders(event, env) {
  if (!configured(env)) return;
  const message = scheduledReminder(event.scheduledTime);
  if (!message) return;
  let cursor;
  do {
    const page = await env.ADMIN_PUSH.list({ prefix: 'device:', limit: 100, cursor });
    for (const entry of page.keys) {
      const record = await env.ADMIN_PUSH.get(entry.name, 'json');
      if (!record || record.lastSlot === message.tag) continue;
      if (record.expiresAt <= Date.now() || !validSubscription(record.subscription)) { await env.ADMIN_PUSH.delete(entry.name); continue; }
      try {
        const payload = await buildPushPayload({ data: JSON.stringify(message), options: { ttl: 300, urgency: 'normal' } }, record.subscription, {
          subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY,
        });
        const response = await fetch(record.subscription.endpoint, { ...payload, redirect: 'error', signal: AbortSignal.timeout(10000) });
        if ([404, 410].includes(response.status)) await env.ADMIN_PUSH.delete(entry.name);
        else if (response.ok) {
          record.lastSlot = message.tag;
          await env.ADMIN_PUSH.put(entry.name, JSON.stringify(record), { expirationTtl: Math.max(60, Math.ceil((record.expiresAt - Date.now()) / 1000)) });
        } else console.error('Push service rejected reminder', response.status);
      } catch { console.error('Reminder delivery failed; device subscription retained.'); }
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
}

export default {
  fetch(request, env) { return new URL(request.url).pathname.startsWith(PREFIX) ? handlePush(request, env) : env.ASSETS.fetch(request); },
  scheduled(event, env, ctx) { ctx.waitUntil(sendReminders(event, env)); },
};
