import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const reviews = JSON.parse(
  readFileSync(new URL("../src/data/reviews.json", import.meta.url), "utf8"),
);
const products = [
  {
    Product_ID: "used-apple",
    Product_Name: "iPhone 14",
    Brand: "Apple",
    Product_Type: "Mobile",
    Condition: "Pre-Owned",
    Price: "120000",
    Stock_Qty: "2",
    Warranty: "3 months",
    Battery_Health: "89%",
    Image_URL1: "/fixture.svg",
  },
  {
    Product_ID: "used-samsung",
    Product_Name: "Galaxy S23",
    Brand: "Samsung",
    Product_Type: "Mobile",
    Condition: "Used",
    Price: "100000",
    Stock_Qty: "1",
    Image_URL1: "/fixture.svg",
  },
  {
    Product_ID: "new-apple",
    Product_Name: "iPhone 16",
    Brand: "Apple",
    Product_Type: "Mobile",
    Condition: "Brand New",
    Price: "220000",
    Stock_Qty: "2",
    Image_URL1: "/fixture.svg",
  },
  {
    Product_ID: "unknown-google",
    Product_Name: "Pixel 8",
    Brand: "Google",
    Product_Type: "Mobile",
    Price: "130000",
    Stock_Qty: "1",
    Image_URL1: "/fixture.svg",
  },
  {
    Product_ID: "sold-apple",
    Product_Name: "iPhone 13",
    Brand: "Apple",
    Product_Type: "Mobile",
    Condition: "Used",
    Price: "90000",
    Stock_Qty: "0",
    Image_URL1: "/fixture.svg",
  },
].map((p) => ({ ...p, Status: "Active" }));
test.beforeEach(async ({ page }) => {
  await page.route("https://script.google.com/macros/s/**/exec*", (route) =>
    route.fulfill({ json: { ok: true, spreadsheetId: "1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8", products, sheet: "Products" } }),
  );
  await page.route("**/fixture.svg", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect x="100" y="30" width="200" height="340" rx="30" fill="#384838"/></svg>',
    }),
  );
});
test("mobile hero stays wide and map shows store details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  const videoStage = page.locator(".atlas-video-stage");
  await expect(videoStage).toBeVisible();
  const size = await videoStage.boundingBox();
  expect(size.width / size.height).toBeGreaterThan(1.7);
  await expect(videoStage.locator(".atlas-video-copy, .atlas-video-caption")).toHaveCount(0);

  await expect(page.locator(".atlas-address")).toBeVisible();
  await expect(page.locator(".atlas-coordinates")).toBeVisible();
  await expect(page.locator(".atlas-map-top button, .atlas-orbit-control")).toHaveCount(0);
  await expect(page.locator(".atlas-address").getByRole("link", { name: /Visit our store/ })).toBeVisible();
  await expect(page.locator(".atlas-address").getByRole("link", { name: "Call Laaba Phones" })).toHaveAttribute("href", /^tel:/);
  await expect(page.locator(".atlas-mobile-map-open")).toHaveCount(0);

  await page.goto("/brands");
  const pixelLogo = page.locator(".brand-directory-logo .brand-logo--google img");
  await expect(pixelLogo).toHaveAttribute("src", "/assets/brands/google-pixel.svg");
  await expect.poll(() => pixelLogo.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
});
test("hero slides change only through manual controls", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Show slide 1: Discover Laaba Phones" })).toHaveAttribute("aria-pressed", "true");
  await page.clock.fastForward(35_000);
  await expect(page.getByRole("button", { name: "Show slide 1: Discover Laaba Phones" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Play slideshow|Pause slideshow/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(page.getByRole("button", { name: "Show slide 2: The Laaba Phones community" })).toHaveAttribute("aria-pressed", "true");
});
test("snow appears only during December in Sri Lanka", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-11-30T18:29:00Z"));
  await page.goto("/");
  await expect(page.locator(".christmas-snow")).toHaveCount(0);
  await page.clock.setFixedTime(new Date("2026-11-30T18:31:00Z"));
  await page.reload();
  await expect(page.locator(".christmas-snow")).toBeVisible();
  await page.clock.setFixedTime(new Date("2026-12-31T18:31:00Z"));
  await page.reload();
  await expect(page.locator(".christmas-snow")).toHaveCount(0);
});
test("pre-owned filters combine with brand, price and stock without relabeling new devices", async ({
  page,
}) => {
  await page.goto("/phones?condition=preowned");
  await expect(page.locator(".product-card")).toHaveCount(3);
  await page.getByLabel("Filter by brand").selectOption("Apple");
  await expect(page.locator(".product-card")).toHaveCount(2);
  await page.getByLabel("In stock only").click();
  await expect(page.getByLabel("In stock only")).toBeChecked();
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card h3")).toHaveText("iPhone 14");
  await page.getByLabel("Max (LKR)").fill("110000");
  await expect(page.locator(".product-card")).toHaveCount(0);
  await page.goto("/phones?condition=unspecified");
  await expect(page.locator(".product-card h3")).toHaveText("Pixel 8");
  await expect(page.locator(".product-card")).not.toContainText("Brand New");
});
test("pre-owned detail gives actual condition and correct WhatsApp destination; cart survives reload", async ({
  page,
}) => {
  await page.goto("/product/used-apple");
  await expect(page.locator(".lp-device-check")).toContainText("89%");
  await expect(page.locator(".lp-device-check")).toContainText("3 months");
  await expect(page.locator(".lp-device-check a")).toHaveAttribute(
    "href",
    /wa\.me\/94779019714\?text=/,
  );
  await page.getByRole("button", { name: "Add to cart", exact: true }).click();
  await page.goto("/cart");
  await expect(page.locator(".cart-summary")).toContainText("120,000");
  await page.reload();
  await expect(page.locator(".cart-summary")).toContainText("120,000");
  await expect(
    page.getByRole("link", { name: /Send order on WhatsApp/ }),
  ).toHaveAttribute("href", /wa\.me\/94779019714\?text=/);
});
test("all supplied reviews are accessible and preserve original text", async ({
  page,
}) => {
  await page.goto("/#reviews");
  await page
    .getByRole("button", { name: "View all reviews", exact: true })
    .click();
  await expect(page.locator(".google-review")).toHaveCount(reviews.length);
  for (let i = 0; i < reviews.length; i++) {
    await expect(
      page.locator(".google-review").nth(i).locator("> p"),
    ).toHaveText(reviews[i].text.replace(/… More$/, "…"));
  }
  await page.getByRole("searchbox", { name: "Search reviews" }).fill("KALHARA");
  await expect(page.locator(".google-review")).toHaveCount(1);
  await expect(page.locator(".google-review")).toContainText(
    "2nd device ek gaththa",
  );
});
test("mobile navigation, search and filters work without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Main navigation" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Pre-owned phones", exact: true })
    .click();
  await expect(page).toHaveURL(/condition=preowned/);
  await page.getByRole("button", { name: /Filter products/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Brand new", { exact: true }).click();
  await expect(page.getByLabel("Brand new", { exact: true })).toBeChecked();
  await page.getByRole("button", { name: /Show .* product/ }).click();
  await expect(page.locator(".product-card h3")).toHaveText("iPhone 16");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("searchbox", { name: "Search phones and accessories" })
    .fill("Galaxy");
  await page.locator(".lp-search > button").click();
  await expect(page.locator(".product-card h3")).toHaveText("Galaxy S23");
});
test("main routes show Laaba branding and render without browser errors", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const path of [
    "/",
    "/phones",
    "/brands",
    "/about",
    "/stores/gampaha",
    "/cart",
    "/admin-key.html",
    "/does-not-exist",
  ]) {
    await page.goto(path);
    if (path === "/admin-key.html") {
      await expect(page.locator(".login-card-logo")).toBeVisible();
    } else {
      await expect(page.locator(".laaba-brand").first()).toBeVisible();
    }
    await expect(page).toHaveTitle(/Laaba Phones/);
    await expect(page.locator("body")).not.toContainText("DPK Mobile");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("video hero has three accessible manual slides, map directions and real inventory links", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/");
  await expect(
    page.getByRole("group", { name: "1 of 3: Discover Laaba Phones" }),
  ).toBeVisible();
  await page.locator("#visit-gampaha").scrollIntoViewIfNeeded();
  await expect(page.locator("#visit-gampaha").getByRole("link", { name: "Get directions" })).toHaveAttribute("href", /google\.com\/maps/);
  await page.getByRole("button", { name: "Next slide", exact: true }).click();
  await expect(
    page.getByRole("group", { name: "2 of 3: The Laaba Phones community" }),
  ).toContainText("10,000");
  await page.getByRole("button", { name: "Next slide", exact: true }).click();
  await expect(
    page.getByRole("group", { name: "3 of 3: Explore the collection" }),
  ).toBeVisible();
  await expect(page.locator(".atlas-device")).toHaveCount(3);
  await expect(page.locator(".atlas-device").first()).toHaveAttribute(
    "href",
    "/product/used-apple",
  );
  await expect(page.getByRole("button", { name: "Play slideshow", exact: true })).toHaveCount(0);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of [
      "Show slide 1: Discover Laaba Phones",
      "Show slide 2: The Laaba Phones community",
      "Show slide 3: Explore the collection",
    ]) {
      await page.getByRole("button", { name, exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
});

test("live 3D starts automatically and offers retry or directions on slow connections", async ({
  page,
}) => {
  const requests = [];
  page.on("request", (request) => {
    if (/tiles\.openfreemap/.test(request.url())) requests.push(request.url());
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.clock.install();
  await page.goto("/");
  await page.locator("#visit-gampaha").scrollIntoViewIfNeeded();
  await expect(page.locator(".atlas-map-preview")).toHaveCount(0);
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  await page.clock.fastForward(31000);
  await expect(
    page.getByRole("button", { name: "Retry 3D map", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".atlas-location iframe")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Open Google Maps", exact: true })).toHaveAttribute("href", /google\.com\/maps/);
});

test("reviews autoplay, pause on interaction, loop, and respect reduced motion", async ({
  page,
}) => {
  await page.route("https://tiles.openfreemap.org/**", (route) =>
    route.abort(),
  );
  await page.goto("/#reviews");
  const rail = page.locator(".gr-rail");
  await rail.scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await expect(page.locator(".google-review")).toHaveCount(reviews.length);
  await expect
    .poll(() => rail.evaluate((el) => el.scrollLeft), { timeout: 12000 })
    .toBeGreaterThan(100);
  await page
    .getByRole("button", { name: "Pause review slideshow", exact: true })
    .click();
  await page.mouse.move(0, 0);
  await expect(
    page.getByRole("button", { name: "Play review slideshow", exact: true }),
  ).toBeVisible();
  await rail.evaluate((el) =>
    el.scrollTo({ left: el.scrollWidth, behavior: "instant" }),
  );
  await page.getByRole("button", { name: "Next reviews", exact: true }).click();
  await expect
    .poll(() => rail.evaluate((el) => el.scrollLeft))
    .toBeLessThanOrEqual(2);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await rail.scrollIntoViewIfNeeded();
  await expect(
    page.getByRole("button", { name: "Play review slideshow", exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Next reviews", exact: true }).click();
  await expect
    .poll(() => rail.evaluate((el) => el.scrollLeft))
    .toBeGreaterThan(100);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("home shows the requested brands and scrolls phone filters on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.locator(".lp-brand-strip > a")).toHaveCount(3);
  for (const brand of ["Apple", "Google", "Samsung"])
    await expect(
      page.locator(`.lp-brand-strip a[href="/phones?brand=${brand}"]`),
    ).toBeVisible();
  await expect(page.locator(".lp-brand-strip .brand-logo--apple .brand-logo__symbol")).toBeVisible();
  await expect(page.locator(".atlas-orbit-control")).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 700 });
  const brandLinks = await page.locator(".lp-brand-strip > a").evaluateAll((links) =>
    links.map((link) => ({ x: link.getBoundingClientRect().x, y: link.getBoundingClientRect().y })),
  );
  expect(new Set(brandLinks.map((link) => link.y)).size).toBe(1);
  await expect(page.locator(".lp-brand-strip .brand-logo--apple .brand-logo__symbol")).toBeVisible();
  const tabs = page.getByRole("group", { name: "Phone collections" });
  await tabs.getByRole("button", { name: "Brand new", exact: true }).click();
  await expect(page.locator(".lp-picks .product-card h3")).toHaveText(
    "iPhone 16",
  );
  await expect(page.locator(".lp-picks .product-condition")).toHaveText(
    "Brand New",
  );
  await tabs.getByRole("button", { name: "Pre-owned", exact: true }).click();
  await expect(page.locator(".lp-picks .product-card")).toHaveCount(3);
  expect(await tabs.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  const tabRows = await tabs.locator("button").evaluateAll((buttons) =>
    [...new Set(buttons.map((button) => button.getBoundingClientRect().top))],
  );
  expect(tabRows).toHaveLength(1);
  await tabs.getByRole("button", { name: "Google", exact: true }).click();
  await expect(tabs.getByRole("button", { name: "Google", exact: true })).toHaveAttribute("aria-pressed", "true");
});
test("WhatsApp helper and branded route transition work on phone and desktop", async ({ page }) => {
  test.setTimeout(60_000);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(page.locator(".lp-guide")).toHaveCount(0);
    const chat = page.getByRole("button", { name: "Open WhatsApp options" });
    await chat.click();
    await expect(page.locator(".laaba-chat-panel")).toBeVisible();
    await expect(page.locator(".laaba-chat-panel a")).toHaveCount(3);
    await page.keyboard.press("Escape");
    await expect(page.locator(".laaba-chat-panel")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.getByRole("link", { name: /Explore all phones/ }).click();
    await expect(page).toHaveURL(/\/phones$/);
    await expect(page.locator(".laaba-route-splash .laaba-brand")).toBeVisible();
    await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
  }
});
test("top navigation and cart show the transition, while product opens show it three times", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/");
  await expect(page.locator('section[aria-label="Discover Laaba Phones"] .atlas-chapter')).toHaveCount(0);
  await page.getByRole("link", { name: "Shop all", exact: true }).click();
  await expect(page.locator(".laaba-route-splash")).toBeVisible();
  await page.waitForTimeout(750);
  expect(await page.locator(".laaba-route-splash .laaba-brand").evaluate((element) => Number(getComputedStyle(element).opacity))).toBeGreaterThan(0.95);
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
  await page.getByRole("link", { name: "Pre-owned phones", exact: true }).first().click();
  await expect(page.locator(".laaba-route-splash")).toBeVisible();
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
  await page.getByRole("link", { name: /Shopping bag/ }).click();
  await expect(page.locator(".laaba-route-splash")).toBeVisible();
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await page.goto("/shop");
    await page.locator(".retail-product-card .product-card-media-link").first().click();
    await expect(page).toHaveURL(/\/product\//);
    if (attempt < 3) {
      await expect(page.locator(".laaba-route-splash")).toBeVisible();
      await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
    } else {
      await expect(page.locator(".laaba-route-splash")).toHaveCount(0, { timeout: 250 });
    }
  }
  const search = page.getByRole("searchbox", { name: "Search phones and accessories" });
  await search.fill("Galaxy");
  await page.getByRole("option", { name: /Galaxy S23/ }).click();
  await expect(page.locator(".laaba-route-splash")).toBeVisible();
  await page.getByRole("link", { name: "Laaba Phones home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0, { timeout: 250 });
});
test("main shopping pages fit phone, tablet and desktop screens", async ({ page }) => {
  test.setTimeout(90_000);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of ["/", "/shop", "/product/used-apple", "/cart", "/about"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page.locator("#main-content main")).toBeVisible();
      await expect(page.getByRole("button", { name: "Open WhatsApp options" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}px ${path} overflow`).toBeLessThanOrEqual(1);
    }
  }
});
for (const width of [390, 1440]) {
  test(`phones is covered on its first frame and Back reveals home immediately at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      window.routePaints = [];
      let previousMain;
      function sample() {
        const main = document.getElementById("main-content");
        if (main && main !== previousMain) {
          previousMain = main;
          const w = document.documentElement.clientWidth;
          const h = document.documentElement.clientHeight;
          const points = [[1, 1], [w - 2, 1], [w / 2, h / 2], [1, h - 2], [w - 2, h - 2]];
          window.routePaints.push({
            path: location.pathname,
            covered: points.every(([x, y]) => !!document.elementFromPoint(x, y)?.closest(".laaba-route-splash")),
            locked: document.getElementById("root").inert,
          });
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("link", { name: /Explore all phones/ }).click();
    await expect.poll(() => page.evaluate(() => window.routePaints.length)).toBe(2);
    await page.goBack();
    await expect.poll(() => page.evaluate(() => window.routePaints.slice(1))).toEqual([
      { path: "/phones", covered: true, locked: true },
      { path: "/", covered: false, locked: false },
    ]);
    await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
    await expect(page.locator("#root")).toHaveJSProperty("inert", false);
    await expect(page.getByRole("button", { name: "Open WhatsApp options" })).toBeEnabled();
  });
}
test("the cover releases after a query-only Back even when animation events are unavailable", async ({ page }) => {
  await page.goto("/phones");
  await page.addStyleTag({ content: ".laaba-route-splash { animation: none !important; }" });
  await page.locator("header").getByRole("link", { name: "Pre-owned phones" }).click();
  await expect(page.locator("#root")).toHaveJSProperty("inert", true);
  await page.goBack();
  await expect(page).toHaveURL(/\/phones$/);
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
  await expect(page.locator("#root")).toHaveJSProperty("inert", false);
});
test("reduced motion navigation skips the branded splash", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("link", { name: /Explore all phones/ }).click();
  await expect(page).toHaveURL(/\/phones$/);
  await expect(page.locator(".laaba-route-splash")).toHaveCount(0);
});
test("a slow startup hands off to product skeletons after the transition budget", async ({ page }) => {
  let releaseScript, releaseCatalog;
  const scriptGate = new Promise(resolve => { releaseScript = resolve; });
  const catalogGate = new Promise(resolve => { releaseCatalog = resolve; });
  await page.route("**/src/main.jsx", async route => {
    await scriptGate;
    await route.continue();
  });
  await page.route("https://script.google.com/macros/s/**/exec*", async route => {
    await catalogGate;
    await route.fulfill({ json: { ok: true, spreadsheetId: "1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8", products, sheet: "Products" } });
  });
  try {
    await page.goto("/product/used-apple", { waitUntil: "commit" });
    await expect(page.getByRole("status", { name: "Loading storefront" })).toBeVisible();
    await page.waitForFunction(() => performance.now() >= 1800);
    releaseScript();
    await expect(page.locator(".detail-page .product-skeleton").first()).toBeVisible();
    await expect(page.locator(".laaba-route-splash")).toHaveCount(0, { timeout: 250 });
    await expect(page.getByRole("status", { name: "Loading products" })).toBeVisible();
    await page.getByRole("link", { name: "Shop all", exact: true }).click();
    await expect(page.locator(".laaba-route-splash")).toBeVisible();
    await expect(page.locator(".laaba-route-splash")).toHaveCount(0, { timeout: 2000 });
    await expect(page.getByRole("status", { name: "Loading products" })).toBeVisible();
    await expect(page.locator("#root")).toHaveJSProperty("inert", false);
  } finally {
    releaseScript();
    releaseCatalog();
  }
  await expect(page.locator(".product-card").first()).toBeVisible();
});
test("catalog loading uses product-shaped placeholders and iPhone promotion uses the supplied photo", async ({ page }) => {
  let releaseCatalog;
  const catalogGate = new Promise((resolve) => { releaseCatalog = resolve; });
  await page.route("https://script.google.com/macros/s/**/exec*", async (route) => {
    await catalogGate;
    const phones = Array.from({ length: 26 }, (_, i) => ({
      ...products[0], Product_ID: `phone-${i}`, Product_Name: `Phone ${i}`,
    }));
    const accessories = Array.from({ length: 21 }, (_, i) => ({
      ...products[0], Product_ID: `case-${i}`, Product_Name: `Phone case ${i}`, Product_Type: "Accessories",
    }));
    await route.fulfill({ json: { ok: true, spreadsheetId: "1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8", products: [...phones, ...accessories], sheet: "Products" } });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  try {
    await expect(page.locator(".lp-product-grid .product-skeleton")).toHaveCount(8);
    await expect(page.locator(".lp-product-grid .product-skeleton__actions")).toHaveCount(8);
  } finally {
    releaseCatalog();
  }
  await expect(page.locator(".lp-collection.apple")).toHaveCSS("background-image", /images\.jpg/);
  await expect(page.locator(".lp-collection.apple img")).toHaveCount(0);
  const desktopCards = await page.locator(".lp-collections > a").evaluateAll((cards) =>
    cards.map((card) => card.getBoundingClientRect().y),
  );
  expect(desktopCards).toHaveLength(2);
  expect(desktopCards[0]).toBe(desktopCards[1]);
  for (const label of ["phones", "accessories"]) {
    const first = page.getByRole("region", { name: `${label} row 1`, exact: true });
    const second = page.getByRole("region", { name: `${label} row 2`, exact: true });
    await expect(first.locator(".product-card")).toHaveCount(10);
    await expect(second.locator(".product-card")).toHaveCount(10);
    await page.getByRole("button", { name: `Next ${label} row 1` }).click();
    await expect.poll(() => first.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
    expect(await second.evaluate(node => node.scrollLeft)).toBe(0);
    await page.getByRole("button", { name: `Next ${label} row 2` }).click();
    await expect.poll(() => second.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const label of ["phones", "accessories"]) {
    const track = page.getByRole("region", { name: label, exact: true });
    await expect(track.locator(".product-card")).toHaveCount(6);
    expect(await track.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
    expect(await track.evaluate(el => getComputedStyle(el).gridTemplateRows.split(" ").length)).toBe(3);
    await expect(page.getByRole("button", { name: `Next ${label} row 1` })).toHaveCount(0);
  }
  const mobileCards = await page.locator(".lp-collections > a").evaluateAll((cards) =>
    cards.map((card) => card.getBoundingClientRect().y),
  );
  expect(mobileCards[1]).toBeGreaterThan(mobileCards[0]);
  await expect(page.locator(".lp-accessory-picks .product-card").first()).toBeVisible();
  const budgets = await page.locator(".lp-budget a").evaluateAll(nodes => nodes.map(node => node.offsetTop));
  expect(new Set(budgets).size).toBe(1);
  for (const label of ["phones", "accessories"]) {
    await page.getByRole("link", { name: `Explore all ${label}`, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${label}$`));
    await expect(page.locator(".catalog-results .product-card").first()).toBeVisible();
    await page.goBack();
  }
});

test("customer slides include the full Facebook album and preserve the original post", async ({ page }) => {
  test.setTimeout(60_000);
  const manifest = JSON.parse(readFileSync(new URL("../src/data/customer-photos.json", import.meta.url), "utf8"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator(".customer-slide img")).toHaveCount(4);
  await page.getByText("View original Facebook post").click();
  await expect(page.locator(".lp-customer-embed iframe")).toHaveAttribute("src", /facebook\.com\/plugins\/post/);
  await page.getByRole("link", { name: "See all customer photos" }).click();
  await expect(page).toHaveURL(/\/happy-customers$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Happy customers");
  const seen = new Set();
  const first = page.locator(".customer-slide").first();
  for (let index = 0; index < manifest.length; index++) {
    seen.add(new URL(await first.getAttribute("href")).searchParams.get("fbid"));
    await page.getByRole("button", { name: "Next customer photo", exact: true }).click();
  }
  expect([...seen].sort()).toEqual(manifest.map(photo => photo.id).sort());
  await expect(first).toHaveAttribute("href", new RegExp(manifest[0].id));
  for (const [width, columns] of [[1440, 4], [390, 2], [320, 2]]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator(".customer-slide img")).toHaveCount(columns);
    await page.locator(".customer-slide img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
    await expect(page.locator(".customer-slide img").first()).toHaveCSS("object-fit", "contain");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("customer slides autoplay on every customer page, pause, and respect reduced motion", async ({ page }) => {
  await page.clock.install();
  for (const path of ["/", "/why-laaba", "/happy-customers"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const carousel = page.getByRole("region", { name: "Laaba Phones customer photos", exact: true });
    await carousel.scrollIntoViewIfNeeded();
    await page.mouse.move(0, 0);
    await expect(carousel.locator(".customer-slides")).toHaveAttribute("aria-live", "off");
    const before = await carousel.locator(".customer-slide").first().getAttribute("href");
    await page.clock.fastForward(5000);
    await expect(carousel.locator(".customer-slide").first()).not.toHaveAttribute("href", before);
    await page.getByRole("button", { name: "Pause customer slideshow", exact: true }).click();
    const paused = await carousel.locator(".customer-slide").first().getAttribute("href");
    await page.clock.fastForward(10_000);
    await expect(carousel.locator(".customer-slide").first()).toHaveAttribute("href", paused);
    await page.getByRole("button", { name: "Next customer photo", exact: true }).press("ArrowLeft");
    await expect(carousel.locator(".customer-slide").first()).not.toHaveAttribute("href", paused);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("button", { name: "Play customer slideshow", exact: true })).toBeVisible();
  const first = page.locator(".customer-slide").first();
  const initial = await first.getAttribute("href");
  await page.clock.fastForward(10000);
  await expect(first).toHaveAttribute("href", initial);
});

test("phone exchange prepares the entered details and box choice for WhatsApp", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  await page.goto("/");
  await page.evaluate(() => { window.open = url => { window.exchangeUrl = url; }; });
  await page.getByRole("button", { name: "Open WhatsApp options" }).click();
  await page.getByText("Exchange my phone", { exact: true }).click();
  const send = page.getByRole("button", { name: "Send to WhatsApp" });
  await send.click();
  expect(await page.evaluate(() => window.exchangeUrl)).toBeUndefined();
  for (const [label, value] of [["Model", "Galaxy S23+"], ["Storage", "256 GB"], ["RAM", "8 GB"], ["Color", "Black & green"]]) {
    await page.getByRole("combobox", { name: label, exact: true }).fill(value);
  }
  for (const fullSet of [false, true]) {
    await page.getByLabel("Full set with box").setChecked(fullSet);
    await send.click();
    const url = new URL(await page.evaluate(() => window.exchangeUrl));
    expect(url.origin + url.pathname).toBe("https://wa.me/94779019714");
    expect(url.searchParams.get("text").split("\n").slice(1)).toEqual([
      "Model: Galaxy S23+", "Storage: 256 GB", "RAM: 8 GB", "Color: Black & green", `Full set with box: ${fullSet ? "Yes" : "No"}`,
    ]);
  }
});

test("exchange suggestions narrow a brand to models and support keyboard selection", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open WhatsApp options" }).click();
  await page.getByText("Exchange my phone", { exact: true }).click();
  const model = page.getByRole("combobox", { name: "Model" });
  await model.fill("s");
  await page.getByRole("option", { name: "Samsung", exact: true }).click();
  await expect(model).toHaveValue("Samsung ");
  await model.fill("Samsung S23 Ultra");
  await expect(page.getByRole("option", { name: "Samsung Galaxy S23 Ultra", exact: true })).toBeVisible();
  await model.press("ArrowDown");
  await model.press("Enter");
  await expect(model).toHaveValue("Samsung Galaxy S23 Ultra");
  for (const [field, query, choice] of [["Storage", "256g", "256 GB"], ["RAM", "12", "12 GB"], ["Color", "titanium gr", "Titanium Gray"]]) {
    const input = page.getByRole("combobox", { name: field, exact: true });
    await input.fill(query);
    await page.getByRole("option", { name: choice, exact: true }).click();
    await expect(input).toHaveValue(choice);
  }
});

test("Why Laaba Phones links the warranties, customer gallery and illustrated buying guides", async ({ page }) => {
  await page.goto("/");
  const campaign = page.getByRole("region", { name: "More than just phones." });
  await campaign.scrollIntoViewIfNeeded();
  await expect(campaign.locator(".customer-prints")).toHaveCount(0);
  await page.locator("header nav").getByRole("link", { name: "Why Laaba Phones" }).click();
  await expect(page.locator(".route-motto")).toHaveText("More than just phones");
  await expect(page).toHaveURL(/\/why-laaba$/);
  await expect(page.getByRole("heading", { name: "5-year software warranty" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "6-month phone-to-phone warranty" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See all customer photos" })).toHaveAttribute("href", "/happy-customers");
  await page.getByRole("link", { name: "All buying guides" }).click();
  await expect(page.locator(".guide-card img")).toHaveCount(11);
  await page.locator(".guide-card").first().click();
  await expect(page.locator("article h1")).toHaveText("Choosing a phone shop in Gampaha: what to compare");
  await expect(page.locator(".guide-prose section")).toHaveCount(4);
  expect(JSON.parse(await page.locator("#page-structured-data").textContent()).some(schema => schema["@type"] === "BlogPosting")).toBe(true);
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/#why-laaba");
  await expect(page).toHaveURL(/\/why-laaba$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("local collections show matching live products, FAQs and production canonicals", async ({ page }) => {
  for (const [path, heading, names] of [
    ["/google-pixel-gampaha", "Google Pixel phones in Gampaha", ["Pixel 8"]],
    ["/iphones-gampaha", "iPhones in Gampaha", ["iPhone 14", "iPhone 16", "iPhone 13"]],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.locator(".local-products .product-card h3")).toHaveText(names);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://laabaphones.com${path}`);
    const schemas = JSON.parse(await page.locator("#page-structured-data").textContent());
    expect(schemas.find(schema => schema["@type"] === "FAQPage").mainEntity).toHaveLength(3);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});

test("published Google Sheet JSON preserves new and used conditions and prices", async ({
  page,
}) => {
  await page.route("https://script.google.com/macros/s/**/exec*", (route) =>
    route.abort(),
  );
  const rows = [products[0], { ...products[2], Condition: "New" }];
  const cell = (value) => '"' + String(value).replaceAll('"', '""') + '"';
  const csv = [
    "Product_ID,Data(json)",
    ...rows.map((product) =>
      [cell(product.Product_ID), cell(JSON.stringify(product))].join(","),
    ),
  ].join("\n");
  await page.route("https://docs.google.com/spreadsheets/**", (route) =>
    route.fulfill({ contentType: "text/csv", body: csv }),
  );
  await page.goto("/phones?condition=new");
  await expect(page.locator(".product-card h3")).toHaveText("iPhone 16");
  await expect(page.locator(".product-condition")).toHaveText("New");
  await expect(page.locator(".product-card")).toContainText("220,000");
  await page.goto("/phones?condition=preowned");
  await expect(page.locator(".product-card h3")).toHaveText("iPhone 14");
  await expect(page.locator(".product-condition")).toHaveText("Pre-Owned");
  await expect(page.locator(".product-card")).toContainText("120,000");
});

test("hero requests exactly one randomly selected video and search suggestions use catalog", async ({
  page,
}) => {
  const videoRequests = [];
  await page.route("**/assets/Videos/*.mp4", (route) => {
    videoRequests.push(route.request().url());
    route.fulfill({ contentType: "video/mp4", body: "" });
  });
  await page.goto("/");
  const video = page.locator(".atlas-video-stage video source");
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute("src", /hero%20video[123]\.mp4/);
  await expect.poll(() => videoRequests.length).toBeGreaterThan(0);
  expect(
    new Set(videoRequests.map((url) => url.match(/hero%20video[123]/)?.[0]))
      .size,
  ).toBe(1);
  await page
    .getByRole("searchbox", { name: "Search phones and accessories" })
    .fill("Galaxy");
  await expect(
    page.getByRole("listbox", { name: "Product suggestions" }),
  ).toContainText("Galaxy S23");
  await page.locator(".lp-search button[type=submit]").first().click();
  await expect(page).toHaveURL(/\/shop\?q=Galaxy/);
  await expect(page.locator(".product-card h3")).toHaveText("Galaxy S23");
  await expect(
    page.getByRole("searchbox", { name: "Search phones and accessories" }),
  ).toHaveValue("Galaxy");
});

test("collections precede trust and location sections and excluded review is absent", async ({
  page,
}) => {
  await page.goto("/");
  const positions = await page
    .locator(".lp-collections, .lp-why, #visit-gampaha")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().top + scrollY),
    );
  expect(positions[0]).toBeLessThan(positions[1]);
  expect(positions[1]).toBeLessThan(positions[2]);
  await expect(page.locator(".google-review")).toHaveCount(reviews.length);
  await expect(page.locator("#reviews")).not.toContainText("Hirantha Dias");
});
