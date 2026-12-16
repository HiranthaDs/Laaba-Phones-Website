import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { guides } from "../src/data/buyingGuides.js";
import photos from "../src/data/customer-photos.json" with { type: "json" };
import { CONFIG } from '../src/config.js';

const dist = resolve("dist");
const manifest = JSON.parse(await readFile(resolve(dist, "seo-manifest.json"), "utf8"));
const sitemap = await readFile(resolve(dist, "sitemap.xml"), "utf8");
const robots = await readFile(resolve(dist, "robots.txt"), "utf8");
const routes = new Set(manifest.pages.map(page => page.path));
const titles = new Set();
assert(Number.isInteger(manifest.products) && manifest.products >= 0, "Invalid catalogue count");
const snapshot = JSON.parse(await readFile(resolve(dist, "catalog-snapshot.json"), "utf8"));
assert.equal(snapshot.spreadsheetId, CONFIG.spreadsheetId, "Catalogue belongs to a different spreadsheet");
assert.equal(snapshot.products.length, manifest.products, "Incomplete offline catalogue");
assert.equal(snapshot.fetchedAt, manifest.fetchedAt, "Catalogue snapshots disagree");
assert(Number.isFinite(Date.parse(manifest.fetchedAt)), "Catalogue needs a real fetch timestamp");
assert(robots.includes(`Sitemap: ${manifest.site}/sitemap.xml`), "Missing sitemap discovery");
assert(!robots.includes("Disallow: /cart"), "Allow crawlers to see noindex on the cart");
for (const page of manifest.pages) {
  const html = await readFile(resolve(dist, page.file), "utf8");
  assert(!/DPK Mobile|dpkmobile\.com|0773852437|stores\/ja-ela|stores\/kandana/i.test(html), `Old branding: ${page.path}`);
  assert(html.includes('type="module"'), `Missing interactive application: ${page.path}`);
  assert.equal((html.match(/rel="canonical"/g) || []).length, 1, `Duplicate canonical: ${page.path}`);
  assert(html.includes(`rel="canonical" href="${manifest.site}${page.path.replaceAll("&", "&amp;")}"`), `Wrong canonical: ${page.path}`);
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, `Expected one initial h1: ${page.path}`);
  const initial = html.match(/class="static-storefront"[\s\S]*?<noscript>/)?.[0];
  assert(initial?.includes("<main>"), `Content only in JavaScript/noscript: ${page.path}`);
  assert(initial.includes('href="/phones"'), `Missing crawlable navigation: ${page.path}`);
  assert(!titles.has(page.title), `Duplicate title: ${page.title}`);
  titles.add(page.title);
  const schemas = JSON.parse(html.match(/id="page-structured-data" type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  for (const schema of schemas) assert(schema["@type"] && schema["@context"], `Invalid schema on ${page.path}`);
  if (page.path.startsWith("/product/")) {
    const product = schemas.find(schema => schema["@type"] === "Product");
    assert(product?.name && product.url === manifest.site + page.path, `Missing product entity: ${page.path}`);
    const seed = JSON.parse(html.match(/id="catalog-bootstrap" type="application\/json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(seed.products.length, 1);
    assert.equal(product.name, seed.products[0].Product_Name);
    if (product.offers) {
      assert(Number(product.offers.price) > 0 && product.offers.priceCurrency === "LKR", `Invalid offer: ${page.path}`);
      if (seed.products[0].Stock_Qty === 0) assert.equal(product.offers.availability, "https://schema.org/OutOfStock");
    }
  }
  if (page.noindex) {
    assert(html.includes('content="noindex, follow"'), `Missing noindex: ${page.path}`);
    assert(!sitemap.includes(`<loc>${manifest.site}${page.path}</loc>`), `Private/error page in sitemap: ${page.path}`);
  } else assert(sitemap.includes(`<loc>${manifest.site}${page.path}</loc>`), `Missing sitemap entry: ${page.path}`);
  for (const [, raw] of initial.matchAll(/<a href="(\/[^"]*)"/g)) {
    const url = new URL(raw.replaceAll("&amp;", "&"), manifest.site);
    assert(routes.has(url.pathname), `Broken initial link ${raw} on ${page.path}`);
  }
}
for (const guide of guides) {
  for (const size of [800, 1600]) await access(resolve(dist, `assets/seo/${guide.image}-${size}.webp`));
  const html = await readFile(resolve(dist, `blog/${guide.slug}.html`), "utf8");
  for (const [heading] of guide.sections) assert(html.includes(heading.replaceAll("&", "&amp;").replaceAll("'", "&#39;")), `Missing article section: ${guide.slug}`);
}
for (const { id } of photos) await access(resolve(dist, `assets/happy-customers/${id}.webp`));
const redirects = await readFile(resolve(dist, "_redirects"), "utf8");
assert(!/^\/\*\s+\/index\.html\s+200\s*$/m.test(redirects), "Do not return homepage for missing URLs");
const worker = JSON.parse(await readFile(resolve("wrangler.json"), "utf8"));
assert.equal(worker.name, "laaba-phones-website");
assert.equal(worker.assets.html_handling, "auto-trailing-slash");
assert.equal(worker.assets.not_found_handling, "404-page");
const admin = await readFile(resolve(dist, "admin-key.html"), "utf8");
assert(/noindex/.test(admin), "Admin must remain noindex in initial HTML");
console.log(`SEO audit passed: ${manifest.pages.length} pages, ${manifest.products} products, ${guides.length} guides and ${photos.length} customer photos. Initial content, links, canonicals, schemas, sitemap and 404 configuration verified.`);
