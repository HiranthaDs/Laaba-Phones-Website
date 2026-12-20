import { test, expect } from '@playwright/test';

const spreadsheetId = '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8';
const seed = (id, name, status = 'Active') => ({
  Product_ID: id, Product_Name: name, Brand: 'Apple', Category: 'Mobile', Product_Type: 'Smartphone',
  Status: status, Condition: 'Brand New', Stock_Qty: 2, Price: 200000, images: [],
  Timestampup: new Date().toISOString(), _revision: 'original-' + id,
  variants: [{ ram: '8GB', rom: '128GB', color: 'Black', price: 200000, discountPrice: 0, stockQty: 2 }],
});

async function connect(page, initial = [seed('ABCDEFGHIJKLMNOP', 'iPhone 16'), seed('QRSTUVWXYZABCDEF', 'Archived phone', 'Archived')]) {
  let products = structuredClone(initial);
  const requests = [];
  let conflict = false;
  await page.route('https://docs.google.com/spreadsheets/**', route => route.fulfill({ contentType: 'text/csv', body: '' }));
  await page.route('https://script.google.com/macros/s/**/exec*', async route => {
    const request = route.request();
    const data = request.method() === 'POST' ? request.postDataJSON() : { action: 'catalog' };
    requests.push(data);
    let result = { ok: true, version: 7, spreadsheetId };
    if (data.action === 'authenticate') {
      if (data.accessKey !== 'private-test-password' && data.sessionToken !== 'laaba_session_test-device') result = { ok: false, code: 'AUTH_REQUIRED', error: 'The admin access key is incorrect.' };
      else { result.authenticated = true; result.sessionToken = 'laaba_session_test-device'; result.expiresAt = Date.now() + 90 * 86400000; }
    } else if (data.action === 'listProducts' || data.action === 'catalog') {
      result.products = data.action === 'catalog' ? products.filter(product => product.Status === 'Active') : products;
    } else if (data.action === 'upsertProduct') {
      if (conflict) result = { ok: false, error: 'This product changed since you opened it. Close the editor, refresh inventory, and try again.' };
      else {
        const product = { ...data.product, _revision: 'saved-' + Date.now(), Timestampup: new Date().toISOString() };
        products = [product, ...products.filter(item => item.Product_ID !== product.Product_ID)];
        result.product = product;
      }
    } else if (data.action === 'setProductStatuses') {
      products = products.map(product => data.products.some(item => item.Product_ID === product.Product_ID) ? { ...product, Status: data.status, _revision: 'new-' + Date.now() } : product);
      result.products = products.filter(product => data.products.some(item => item.Product_ID === product.Product_ID));
    } else if (data.action === 'uploadImage') result.thumbnailUrl = 'https://example.test/image.webp';
    await route.fulfill({ json: result });
  });
  await page.goto('/admin-key.html');
  await page.getByLabel('Admin password').fill('private-test-password');
  await page.getByRole('button', { name: 'Open admin portal' }).click();
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  await expect(page.locator('.workspace-bar img[alt="Laaba Phones"]')).toBeVisible();
  await expect(page.locator('.sync-state')).toBeVisible();
  return { requests, setProducts: value => { products = value; }, conflict: () => { conflict = true; } };
}

test('daily update saves exact variant prices and stock without a wizard', async ({ page }) => {
  const api = await connect(page);
  const row = page.getByRole('article', { name: 'iPhone 16', exact: true });
  await row.getByRole('button', { name: /Quick update/ }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Stock quantity')).toBeVisible();
  await dialog.getByLabel('Regular price (LKR)').fill('185000');
  await dialog.getByLabel('Stock quantity').fill('0');
  await dialog.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  const saved = api.requests.find(request => request.action === 'upsertProduct');
  expect(saved.product.variants[0].price).toBe(185000);
  expect(saved.product.variants[0].stockQty).toBe(0);
  expect(saved.product._revision).toBe('original-ABCDEFGHIJKLMNOP');
  expect(saved.spreadsheetId).toBe(spreadsheetId);
  await expect(row).toContainText('185,000');
  await expect(page.locator('.admin-toast')).toContainText('Price & stock updated');
});

test('create and save another use defaults, generated IDs and image links', async ({ page }) => {
  const api = await connect(page, []);
  await expect(page.getByText('Your new inventory starts here')).toBeVisible();
  await page.getByRole('button', { name: 'Add new product' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Product name', { exact: false }).fill('iPhone 17');
  await dialog.getByRole('combobox', { name: /^Brand/ }).fill('Apple');
  await dialog.getByLabel('Regular price (LKR)').fill('250000');
  await dialog.locator('summary').filter({ hasText: /^Images/ }).click();
  await dialog.getByLabel('Or paste an image link').fill('https://example.test/iphone.jpg');
  await dialog.getByRole('button', { name: 'Add image link' }).click();
  await dialog.getByRole('button', { name: 'Save & add another' }).click();
  await expect(dialog.getByLabel('Product name', { exact: false })).toHaveValue('');
  await expect(page.locator('.admin-toast')).toBeVisible();
  await expect(page.locator('.admin-toast')).toContainText('Product added');
  const saved = api.requests.find(request => request.action === 'upsertProduct');
  expect(saved.createOnly).toBe(true);
  expect(saved.product.Product_ID).toMatch(/^[A-Z]{16}$/);
  expect(saved.product.Category).toBe('Mobile');
  expect(saved.product.images).toEqual(['https://example.test/iphone.jpg']);
});

test('bulk archive and restore keep records visible in admin', async ({ page }) => {
  await connect(page);
  page.on('dialog', dialog => dialog.accept());
  await page.getByLabel('Select iPhone 16', { exact: true }).check();
  await page.getByLabel('Bulk publishing status').selectOption('Archived');
  await page.getByRole('button', { name: 'Apply status' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Confirm archive|Confirm status change/ }).click();
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByLabel('Filter product status').selectOption('Archived');
  await expect(page.locator('.inventory-card')).toHaveCount(2);
  await page.getByLabel('Select iPhone 16', { exact: true }).check();
  await page.getByLabel('Bulk publishing status').selectOption('Active');
  await page.getByRole('button', { name: 'Apply status' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /Confirm archive|Confirm status change/ }).click();
  await expect(page.locator('.inventory-card')).toHaveCount(1);
  await page.getByLabel('Filter product status').selectOption('Active');
  await expect(page.locator('.inventory-card')).toHaveCount(1);
  await expect(page.locator('.inventory-grid')).toContainText('iPhone 16');
});

test('refresh reads private inventory and an empty result stays empty', async ({ page }) => {
  const api = await connect(page);
  api.setProducts([]);
  await page.getByRole('button', { name: 'Refresh inventory' }).click();
  await expect(page.getByText('Your new inventory starts here')).toBeVisible();
  expect(api.requests.filter(request => request.action === 'listProducts')).toHaveLength(2);
});

test('stale edits show a useful error and preserve the form', async ({ page }) => {
  const api = await connect(page); api.conflict();
  await page.getByRole('article', { name: 'iPhone 16', exact: true }).getByRole('button', { name: /Quick update/ }).click();
  await page.getByLabel('Stock quantity').fill('5');
  await page.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('changed since you opened');
  await expect(page.getByLabel('Stock quantity')).toHaveValue('5');
});

test('inactive is not active and all products can be reached using pagination', async ({ page }) => {
  await connect(page, [seed('inactive', 'Inactive phone', 'Inactive'), ...Array.from({ length: 30 }, (_, index) => seed('ID' + index, 'Phone ' + index))]);
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByLabel('Filter product status').selectOption('Active');
  await expect(page.locator('.inventory-card')).toHaveCount(25);
  await expect(page.locator('.inventory-grid')).not.toContainText('Inactive phone');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect(page.locator('.inventory-card')).toHaveCount(5);
});

test('mobile inventory and editor fit the viewport', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connect(page);
  await expect(page.getByRole('button', { name: 'Add new product' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('.lp-header, .lp-footer, .lp-announcement')).toHaveCount(0);
  const firstCard = await page.locator('.inventory-card').first().boundingBox();
  expect(firstCard.y).toBeLessThan(300);
  expect(firstCard.height).toBeLessThan(320);
  expect(firstCard.width).toBeLessThan(190);
  await expect(page.locator('.inventory-card')).toHaveCount(2);
  await page.screenshot({ path: testInfo.outputPath('admin-mobile.png'), fullPage: true });
  await page.getByRole('article', { name: 'iPhone 16', exact: true }).getByRole('button', { name: 'Open iPhone 16' }).click();
  await expect(page.getByRole('dialog', { name: 'iPhone 16 actions' })).toBeVisible();
  await page.getByRole('button', { name: /Change price & stock/ }).click();
  await expect(page.getByRole('button', { name: 'Save product', exact: true })).toBeVisible();
  const box = await page.getByRole('dialog').boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  await page.screenshot({ path: testInfo.outputPath('editor-mobile.png') });
});

test('mobile menu contains inventory filters and install instructions', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connect(page);
  await page.getByRole('button', { name: 'Open workspace menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Workspace menu' });
  await expect(menu.getByRole('heading', { name: 'Inventory view' })).toBeVisible();
  await menu.getByLabel('Menu status filter').selectOption('Archived');
  await menu.getByRole('button', { name: 'Close workspace menu' }).click();
  await expect(page.locator('.inventory-card')).toHaveCount(1);
  await expect(page.locator('.inventory-grid')).toContainText('Archived phone');
  await page.getByRole('button', { name: 'Open workspace menu' }).click();
  await expect(menu.getByRole('heading', { name: 'Install on your phone' })).toBeVisible();
});

test('iPhone install guide is available in English and Sinhala', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1' });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await connect(page);
  await page.getByRole('button', { name: 'Open workspace menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Workspace menu' });
  await expect(menu.getByText('iPhone · English')).toBeVisible();
  await expect(menu.getByText('iPhone · සිංහල')).toBeVisible();
  await expect(menu.getByText('Add to Home Screen', { exact: false }).first()).toBeVisible();
});

test('desktop inventory preview', async ({ page }, testInfo) => {
  await connect(page, [seed('ABCDEFGHIJKLMNOP', 'iPhone 16'), seed('QRSTUVWXYZABCDEF', 'iPhone 15 Pro'), seed('AAAABBBBCCCCDDDD', 'iPhone 14', 'Draft')]);
  await page.screenshot({ path: testInfo.outputPath('admin-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Add new product' }).click();
  await expect(page.getByRole('button', { name: 'Save product', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('editor-desktop.png') });
});

test('offer shortcuts save the exact discount and removing an offer restores regular price', async ({ page }) => {
  const api = await connect(page);
  const row = page.getByRole('article', { name: 'iPhone 16', exact: true });
  await row.getByRole('button', { name: 'Add offer for iPhone 16' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '10%', exact: true }).click();
  await expect(dialog.getByLabel('Offer price (LKR)')).toHaveValue('180000');
  await expect(dialog).toContainText('Customer saves LKR 20,000 (10%)');
  await dialog.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(page.locator('.admin-toast')).toContainText('Offer updated');
  await page.locator('.inventory-tabs').getByRole('button', { name: /Offers/ }).click();
  await expect(page.locator('.inventory-card')).toHaveCount(1);
  await row.getByRole('button', { name: 'Edit offer for iPhone 16' }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Remove offer', exact: true }).click();
  await dialog.getByRole('button', { name: 'Save product', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
  const saves = api.requests.filter(request => request.action === 'upsertProduct');
  expect(saves[0].product.variants[0].discountPrice).toBe(180000);
  expect(saves[1].product.variants[0].discountPrice).toBe(0);
  expect(saves[1].product.variants[0].price).toBe(200000);
});

test('trusted devices reopen without a password and sign out clears remembered access', async ({ page }) => {
  const api = await connect(page);
  const saved = await page.evaluate(() => ({ local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage) }));
  expect(saved.local).toContain('laaba_session_test-device');
  expect(saved.local + saved.session).not.toContain('private-test-password');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Inventory', exact: true })).toBeVisible();
  expect(api.requests.filter(request => request.action === 'authenticate').at(-1).sessionToken).toBe('laaba_session_test-device');
  await page.getByRole('button', { name: 'Open workspace menu' }).click();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByLabel('Admin password')).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('laaba_session_test-device');
  expect(api.requests.some(request => request.action === 'logout')).toBe(true);
});

test('network trouble keeps a trusted device remembered and allows reconnect', async ({ page }) => {
  await connect(page);
  await page.route('https://script.google.com/macros/s/**/exec*', route => route.abort());
  await page.reload();
  await expect(page.getByText('We could not reconnect.', { exact: false })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toContain('laaba_session_test-device');
});

test('offline editing preserves values and disables saving until reconnected', async ({ page }) => {
  await connect(page);
  await page.getByRole('article', { name: 'iPhone 16', exact: true }).getByRole('button', { name: /Quick update/ }).click();
  await page.getByLabel('Stock quantity').fill('7');
  await page.context().setOffline(true);
  await expect(page.getByRole('button', { name: 'Save product', exact: true })).toBeDisabled();
  await expect(page.getByLabel('Stock quantity')).toHaveValue('7');
  await page.context().setOffline(false);
  await expect(page.getByRole('button', { name: 'Save product', exact: true })).toBeEnabled();
});

test('in-app reminders fire once at each Sri Lanka morning time and settings stay reachable', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T02:59:40Z') });
  await connect(page);
  await page.getByRole('button', { name: 'App and daily reminders' }).click();
  await page.getByRole('button', { name: 'Remind me while the portal is open' }).click();
  await page.getByRole('button', { name: 'Close workspace menu' }).click();
  await page.clock.fastForward(25000);
  await expect(page.locator('.admin-toast')).toContainText('8:30 AM');
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await page.clock.fastForward(15000);
  await expect(page.locator('.admin-toast')).toHaveCount(0);
  await page.clock.setSystemTime(new Date('2026-12-20T03:19:55Z'));
  await page.clock.fastForward(15000);
  await expect(page.locator('.admin-toast')).toContainText('8:50 AM');
});

test('login fits desktop and phone with a clearly labelled trusted-device choice', async ({ page }, testInfo) => {
  await page.route('https://script.google.com/**', route => route.fulfill({ json: { ok: true, products: [] } }));
  await page.route('https://docs.google.com/**', route => route.fulfill({ body: '' }));
  await page.goto('/admin-key.html');
  await expect(page.getByLabel('Keep me signed in on this device', { exact: false })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('login-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Open admin portal' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: testInfo.outputPath('login-mobile.png'), fullPage: true });
});
