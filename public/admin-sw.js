// This worker makes the admin installable without storing private inventory or credentials.
// The browser always requests the current app files and data from the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate' || !new URL(event.request.url).pathname.startsWith('/admin-key')) return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#fff"><title>Inventory offline</title><style>body{font:16px -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;background:#f5f5f7;color:#1d1d1f;min-height:90vh;display:grid;place-items:center;margin:0;padding:20px;text-align:center}main{max-width:320px}a{display:inline-block;margin-top:18px;padding:12px 18px;border-radius:10px;background:#007aff;color:#fff;text-decoration:none}</style><main><h1>You are offline</h1><p>Reconnect to load the latest inventory and safely save changes.</p><a href="/admin-key.html">Try again</a></main></html>',
    { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } }
  )));
});
