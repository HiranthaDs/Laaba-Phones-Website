import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { handlePush, scheduledReminder, sendReminders, validSubscription } from '../worker/admin-push.js';

const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/test', keys: { p256dh: 'a'.repeat(87), auth: 'a'.repeat(22) } };
test('daily sends map to 8:30 and 8:50 Sri Lanka time with distinct daily tags', () => {
  const first = scheduledReminder(Date.parse('2026-12-20T03:00:00Z'));
  const second = scheduledReminder(Date.parse('2026-12-20T03:20:00Z'));
  assert.match(first.title, /8:30/); assert.match(second.title, /8:50/);
  assert.notEqual(first.tag, second.tag);
  assert.equal(scheduledReminder(Date.parse('2026-12-20T03:21:00Z')), null);
});
test('only supported HTTPS push providers with valid subscription shapes are accepted', () => {
  assert.equal(validSubscription(subscription), true);
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://localhost/x', 'https://fcm.googleapis.com.evil.test/x', 'https://fcm.googleapis.com:444/x', 'https://name:pass@fcm.googleapis.com/x']) {
    assert.equal(validSubscription({ ...subscription, endpoint }), false);
  }
  assert.equal(validSubscription({ ...subscription, keys: {} }), false);
});
test('unconfigured hosting is explicit; cross-origin and unauthenticated subscriptions are refused', async () => {
  const config = await handlePush(new Request('https://shop.test/api/admin-push/config'), {});
  assert.deepEqual(await config.json(), { ok: true, configured: false, publicKey: null });
  const post = (origin, body = {}) => new Request('https://shop.test/api/admin-push/subscribe', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) });
  assert.equal((await handlePush(post('https://elsewhere.test'), {})).status, 403);
  assert.equal((await handlePush(post('https://shop.test'), {})).status, 503);
  const env = { ADMIN_PUSH: {}, ADMIN_API_URL: 'https://example.test', VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'https://shop.test' };
  assert.equal((await handlePush(post('https://shop.test', { subscription }), env)).status, 401);
});

test('authenticated devices subscribe and unsubscribe without storing login credentials', async t => {
  const records = new Map();
  const env = { ADMIN_PUSH: { get: async key => records.has(key) ? JSON.parse(records.get(key)) : null, put: async (key, value) => records.set(key, value), delete: async key => records.delete(key) }, ADMIN_API_URL: 'https://script.test/exec', VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'https://shop.test' };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, env.ADMIN_API_URL);
    assert.equal(JSON.parse(options.body).sessionToken, 'laaba_session_test');
    return Response.json({ ok: true, authenticated: true, spreadsheetId: '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8' });
  });
  const post = (action, data) => new Request('https://shop.test/api/admin-push/' + action, { method: 'POST', headers: { Origin: 'https://shop.test' }, body: JSON.stringify({ sessionToken: 'laaba_session_test', spreadsheetId: '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8', ...data }) });
  assert.equal((await handlePush(post('subscribe', { subscription }), env)).status, 200);
  assert.equal(records.size, 1);
  assert.ok(![...records.values()][0].includes('laaba_session_test'));
  assert.equal((await handlePush(post('unsubscribe', { endpoint: subscription.endpoint }), env)).status, 200);
  assert.equal(records.size, 0);
});

test('scheduled sender skips already delivered slots and prunes expired devices without sending', async t => {
  const records = new Map([
    ['device:done', { subscription, expiresAt: Date.now() + 10000, lastSlot: '2026-12-20-8:30' }],
    ['device:expired', { subscription, expiresAt: Date.now() - 1000 }],
  ]);
  const env = { ADMIN_PUSH: { list: async () => ({ keys: [...records.keys()].map(name => ({ name })), list_complete: true }), get: async key => records.get(key), delete: async key => records.delete(key) }, ADMIN_API_URL: 'https://script.test', VAPID_PUBLIC_KEY: 'public', VAPID_PRIVATE_KEY: 'private', VAPID_SUBJECT: 'https://shop.test' };
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new Error('No sends expected'); });
  await sendReminders({ scheduledTime: Date.parse('2026-12-20T03:00:00Z') }, env);
  assert.equal(request.mock.callCount(), 0);
  assert.equal(records.has('device:expired'), false);
  assert.equal(records.has('device:done'), true);
});

test('service worker displays branded notifications and focuses an existing admin window', async () => {
  const handlers = {};
  let displayed, focused = false, opened = false;
  const self = {
    addEventListener: (name, callback) => { handlers[name] = callback; },
    registration: { showNotification: async (title, options) => { displayed = { title, options }; } },
    location: { origin: 'https://shop.test' },
    clients: { matchAll: async () => [{ url: 'https://shop.test/admin-key.html', focus: async () => { focused = true; } }], openWindow: async () => { opened = true; } },
  };
  vm.runInNewContext(fs.readFileSync(new URL('../public/admin-sw.js', import.meta.url), 'utf8'), { self, URL });
  let completed;
  handlers.push({ data: { json: () => ({ title: '8:30 AM check', body: 'Check prices', url: 'https://unexpected.test' }) }, waitUntil: promise => { completed = promise; } });
  await completed;
  assert.equal(displayed.title, '8:30 AM check');
  assert.equal(displayed.options.icon, '/admin-logo-192.png');
  assert.equal(displayed.options.data.url, '/admin-key.html');
  handlers.notificationclick({ notification: { close() {} }, waitUntil: promise => { completed = promise; } });
  await completed;
  assert.equal(focused, true); assert.equal(opened, false);
});
