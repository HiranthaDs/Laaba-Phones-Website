import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source = readFileSync(new URL("../Code.gs", import.meta.url), "utf8");
function harness({ hook = "https://example.test/private-build-hook", status = 202, locked = false } = {}) {
  const values = new Map(hook ? [["SEO_DEPLOY_HOOK_URL", hook]] : []);
  const requests = [];
  let releases = 0;
  const context = {
    PropertiesService: { getScriptProperties: () => ({ getProperty: key => values.get(key), setProperty: (key, value) => values.set(key, value) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => !locked, releaseLock: () => { releases++; } }) },
    UrlFetchApp: { fetch: (url, options) => { requests.push({ url, options }); return { getResponseCode: () => status }; } },
  };
  runInNewContext(source, context);
  context.publicCatalog_ = () => ({ products: [{ Product_ID: "one", Price: 100 }] });
  context.hash_ = value => createHash("sha256").update(value).digest("hex");
  return { context, values, requests, releases: () => releases };
}

test("requests a build on catalogue changes, then skips unchanged inventory", () => {
  const fixture = harness();
  fixture.context.refreshSeoIfCatalogChanged();
  fixture.context.refreshSeoIfCatalogChanged();
  assert.equal(fixture.requests.length, 1);
  assert.equal(fixture.requests[0].options.method, "post");
  fixture.context.publicCatalog_ = () => ({ products: [{ Product_ID: "one", Price: 200 }] });
  fixture.context.refreshSeoIfCatalogChanged();
  assert.equal(fixture.requests.length, 2);
  assert.equal(fixture.releases(), 3);
});

test("requests a daily refresh even when inventory is unchanged", () => {
  const fixture = harness();
  fixture.context.refreshSeoIfCatalogChanged();
  fixture.values.set("SEO_LAST_BUILD_AT", String(Date.now() - 86_400_001));
  fixture.context.refreshSeoIfCatalogChanged();
  assert.equal(fixture.requests.length, 2);
});

test("failed hooks do not mark the catalogue synced and can retry", () => {
  const fixture = harness({ status: 500 });
  assert.throws(() => fixture.context.refreshSeoIfCatalogChanged(), /HTTP 500/);
  assert.equal(fixture.values.has("SEO_CATALOG_HASH"), false);
  assert.equal(fixture.values.has("SEO_LAST_BUILD_AT"), false);
  assert.equal(fixture.releases(), 1);
});

test("missing configuration or a held lock causes no outbound request", () => {
  for (const fixture of [harness({ hook: "" }), harness({ locked: true })]) {
    fixture.context.refreshSeoIfCatalogChanged();
    assert.equal(fixture.requests.length, 0);
  }
});
