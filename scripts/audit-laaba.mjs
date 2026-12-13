import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";
async function inspect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== "assets") await inspect(path);
      continue;
    }
    if (!/\.(html|xml|webmanifest)$/.test(entry.name)) continue;
    const text = await readFile(path, "utf8");
    assert(
      !/DPK Mobile|dpkmobile\.com|0773852437|stores\/ja-ela|stores\/kandana/i.test(
        text,
      ),
      `Old branding in ${path}`,
    );
    if (entry.name.endsWith(".html")) {
      assert(text.includes("Laaba Phones"), `Missing branding in ${path}`);
      assert(
        text.includes('type="module"'),
        `Missing interactive storefront in ${path}`,
      );
    }
  }
}
await inspect(resolve("dist"));
const redirects = await readFile(resolve("dist/_redirects"), "utf8");
assert(
  !/^\/\*\s+\/index\.html\s+200\s*$/m.test(redirects),
  "Cloudflare must use its SPA fallback, not a self-matching wildcard rewrite.",
);
const worker = JSON.parse(await readFile(resolve("wrangler.json"), "utf8"));
assert.equal(worker.name, "laaba-phones-website");
assert.equal(worker.assets.not_found_handling, "single-page-application");
console.log("Laaba production branding and interactive page checks passed.");
