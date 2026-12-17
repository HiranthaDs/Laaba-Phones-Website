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
    let result = { ok: true, version: 6, spreadsheetId };
    if (data.action === 'authenticate') {
      if (data.accessKey !== 'private-test-password') result = { ok: false, error: 'The admin access key is incorrect.' };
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
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByLabel('Filter product status').selectOption('Archived');
  await expect(page.locator('.inventory-card')).toHaveCount(2);
  await page.getByLabel('Select iPhone 16', { exact: true }).check();
  await page.getByLabel('Bulk publishing status').selectOption('Active');
  await page.getByRole('button', { name: 'Apply status' }).click();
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
