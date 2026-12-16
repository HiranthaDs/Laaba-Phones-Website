import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

// Run against the local Cloudflare assets server (npx wrangler dev --port 8787).
const base = process.env.SEO_TEST_URL || "http://127.0.0.1:8787";
const manifest = JSON.parse(await readFile(new URL("../dist/seo-manifest.json", import.meta.url), "utf8"));
const pending = manifest.pages.values();
await Promise.all(Array.from({ length: 6 }, async () => {
  for (const page of pending) {
    const response = await fetch(base + page.path);
    assert.equal(response.status, 200, `Direct route failed: ${page.path}`);
    const html = await response.text();
    assert(html.includes(`rel="canonical" href="${manifest.site}${page.path}"`), `Wrong route HTML: ${page.path}`);
  }
}));
for (const path of ["/does-not-exist", "/product/missing-product", "/blog/missing-guide", "/brands/missing-brand"]) {
  const response = await fetch(base + path);
  assert.equal(response.status, 404, `Soft 404: ${path}`);
  assert((await response.text()).includes("noindex"));
}
for (const [from, to] of [["/about", "/stores/gampaha"], ["/customer-gallery.html", "/happy-customers"], ["/brands/apple.html", "/brands/apple"]]) {
  const response = await fetch(base + from, { redirect: "manual" });
  assert([301, 307, 308].includes(response.status), `Missing redirect: ${from}`);
  assert.equal(new URL(response.headers.get("location"), base).pathname, to);
}
const admin = await fetch(base + "/admin-key");
assert.equal(admin.status, 200);
assert((admin.headers.get("x-robots-tag") || "").includes("noindex"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const noJs = await browser.newContext({ javaScriptEnabled: false });
  const page = await noJs.newPage();
  const product = manifest.pages.find(page => page.path.startsWith("/product/"));
  for (const path of ["/", "/phones", "/google-pixel-gampaha", "/iphones-gampaha", "/blog/pixel-10-gampaha-buying-checklist", product.path]) {
    await page.goto(base + path, { waitUntil: "domcontentloaded" });
    assert.equal(await page.locator("main h1").count(), 1);
    assert(await page.locator("main").innerText(), `Empty no-JS page: ${path}`);
    assert(await page.getByRole("link", { name: "Call 077 901 9714", exact: true }).isVisible());
    if (path === "/phones") assert(await page.locator('a[href^="/product/"]').count() > 0);
  }
  await noJs.close();
  const context = await browser.newContext({ reducedMotion: "reduce" });
  // A stalled Sheet must not blank the product or inject noindex over its HTML.
  await context.route(/https:\/\/(script|docs)\.google\.com\//, route => route.abort());
  const livePage = await context.newPage();
  const errors = [];
  livePage.on("pageerror", error => errors.push(error.message));
  await livePage.goto(base + product.path, { waitUntil: "domcontentloaded" });
  await livePage.locator(".detail-copy h1").waitFor();
  assert(!(await livePage.locator('meta[name="robots"]').getAttribute("content")).includes("noindex"));
  assert.equal(await livePage.locator('link[rel="canonical"]').getAttribute("href"), manifest.site + product.path);
  await livePage.locator("header nav").getByRole("link", { name: "Shop all", exact: true }).click();
  await livePage.waitForFunction(() => document.querySelectorAll('.catalog-results .product-card').length > 1);
  await mkdir(new URL("../test-results/", import.meta.url), { recursive: true });
  for (const width of [1440, 390]) {
    await livePage.setViewportSize({ width, height: 1000 });
    for (const path of ["/", "/why-laaba", "/google-pixel-gampaha", "/blog/pixel-10-gampaha-buying-checklist"]) {
      await livePage.goto(base + path, { waitUntil: "domcontentloaded" });
      await livePage.locator("#main-content main").waitFor();
      assert(await livePage.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `Overflow on ${path} at ${width}px`);
      if (path === "/") {
        await livePage.locator(".more-phones").screenshot({ path: `test-results/simple-why-${width}.png` });
        await livePage.locator(".customer-slideshow").scrollIntoViewIfNeeded();
        await livePage.locator(".customer-slide img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
        await livePage.locator(".customer-slideshow").screenshot({ path: `test-results/customer-slideshow-${width}.png` });
      }
    }
  }
  assert.deepEqual(errors, [], "Browser runtime errors");
  console.log(`Production checks passed: ${manifest.pages.length} direct routes, real 404s, redirects, no-JS content, offline catalogue bootstrap/navigation, mobile layouts and screenshots.`);
} finally { await browser.close(); }
