import { chromium } from '@playwright/test';

const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:4173/admin-key.html');
  const result = await page.evaluate(async () => {
    const manifest = await (await fetch('/admin.webmanifest')).json();
    const version = await (await fetch('/admin-version.json', { cache: 'no-store' })).json();
    const registration = await navigator.serviceWorker.ready;
    return {
      title: document.title,
      manifest: manifest.name,
      start: manifest.start_url,
      icons: manifest.icons.length,
      version: Boolean(version.buildId),
      worker: registration.active?.scriptURL,
    };
  });
  if (result.manifest !== 'Laaba Inventory' || result.icons !== 2 || !result.version || !result.worker?.endsWith('/admin-sw.js')) {
    throw new Error('Admin PWA verification failed: ' + JSON.stringify(result));
  }
  let servedNewVersion = false;
  await page.route('**/admin-version.json', route => {
    if (servedNewVersion) return route.continue();
    servedNewVersion = true;
    return route.fulfill({ json: { buildId: 'new-test-version' } });
  });
  await Promise.all([
    page.waitForEvent('load', { timeout: 15000 }),
    page.evaluate(() => window.dispatchEvent(new Event('online'))),
  ]);
  if (!servedNewVersion || !page.url().endsWith('/admin-key.html')) throw new Error('The installed admin did not reload for a new version.');
  process.stdout.write(JSON.stringify(result) + '\n');
} finally {
  await browser.close();
}
