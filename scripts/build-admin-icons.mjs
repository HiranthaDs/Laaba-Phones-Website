// Render an app-icon layout with the original, unmodified shop logo.
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const logo = (await readFile(new URL('../public/laaba-logo.png', import.meta.url))).toString('base64');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const size of [192, 512]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;width:100vw;height:100vh;background:#ffff32;display:grid;place-items:center"><img alt="Laaba Phones" style="display:block;width:80%;height:80%;object-fit:contain" src="data:image/png;base64,${logo}"></body></html>`);
    await page.locator('img').evaluate(image => image.decode());
    await page.screenshot({ path: `public/admin-logo-${size}.png` });
  }
} finally { await browser.close(); }
