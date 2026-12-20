import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash, randomUUID } from 'node:crypto';

function fixture() {
  const rows = [];
  const properties = new Map([['ADMIN_PASSWORD', 'private-test-password']]);
  let locked = false;
  const cell = (r, c) => rows[r - 1]?.[c - 1] ?? '';
  const range = (r, c, height = 1, width = 1) => ({
    getValues: () => Array.from({ length: height }, (_, i) => Array.from({ length: width }, (_, j) => cell(r + i, c + j))),
    getDisplayValues() { return this.getValues().map(row => row.map(String)); },
    setValue(value) { rows[r - 1] ||= []; rows[r - 1][c - 1] = value; return this; },
    setValues(values) { values.forEach((row, i) => row.forEach((value, j) => range(r + i, c + j).setValue(value))); return this; },
    setFontWeight() { return this; }, setBackground() { return this; },
    createTextFinder(id) {
      return { matchEntireCell() { return this; }, matchCase() { return this; }, useRegularExpression() { return this; },
        findAll: () => Array.from({ length: height }, (_, i) => r + i).filter(row => cell(row, c) === id).map(row => ({ getRow: () => row })) };
    },
  });
  const sheet = { getRange: range, getLastRow: () => rows.length, getMaxRows: () => 1000, getMaxColumns: () => 26, getLastColumn: () => Math.max(0, ...rows.map(row => row.length)), getName: () => 'Sheet1', getSheetId: () => 0, getFrozenRows: () => 1, setFrozenRows() {} };
  const context = {
    SpreadsheetApp: { openById: id => { assert.equal(id, '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8'); return { getSheets: () => [sheet], getSheetByName: name => name === 'Sheet1' ? sheet : null }; }, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperties: () => Object.fromEntries(properties), getProperty: key => properties.get(key), setProperty: (key, value) => properties.set(key, value), deleteProperty: key => properties.delete(key) }) },
    Utilities: { getUuid: randomUUID },
    LockService: { getScriptLock: () => ({ waitLock: () => { assert.equal(locked, false); locked = true; }, releaseLock: () => { locked = false; } }) },
    DriveApp: { getFolderById: id => { assert.equal(id, '1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M'); return { getName: () => 'Laaba product images' }; } },
    Logger: { log() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ setMimeType: () => JSON.parse(text) }) },
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(new URL('../Code.gs', import.meta.url), 'utf8'), context);
  context.hash_ = value => createHash('sha256').update(value).digest('hex');
  // Create values inside the VM, matching Apps Script's realm.
  const call = (name, ...args) => {
    context.__args = JSON.stringify(args);
    return JSON.parse(JSON.stringify(vm.runInContext(name + '(...JSON.parse(__args))', context)));
  };
  const post = payload => call('doPost', { postData: { contents: JSON.stringify({ spreadsheetId: context.SETUP_SPREADSHEET_ID, accessKey: 'private-test-password', ...payload }) } });
  return { context, rows, properties, call, post };
}
const product = (id = 'ABCDEFGHIJKLMNOP') => ({ Product_ID: id, Product_Name: 'iPhone 16', Brand: 'Apple', Category: 'Mobile', Product_Type: 'Smartphone', Status: 'Active', images: [], variants: [{ price: 200000, discountPrice: 190000, stockQty: 3 }] });

test('setup targets the first published tab and is repeatable without removing data', () => {
  const f = fixture(); f.context.setupAdmin();
  assert.equal(f.rows[0][0], 'Product_ID');
  assert.equal(f.properties.get('IMAGE_FOLDER_ID'), '1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M');
  assert.equal(f.properties.has('ADMIN_PASSWORD'), false);
  const saved = f.call('upsertProduct_', product(), true);
  f.rows[0].push('Private cost'); f.rows[1].push('=100+5');
  const before = JSON.stringify(f.rows);
  f.properties.set('IMAGE_FOLDER_ID', 'old-folder');
  f.context.setupAdmin();
  assert.equal(f.properties.get('IMAGE_FOLDER_ID'), '1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M');
  assert.equal(JSON.stringify(f.rows), before);
  assert.equal(saved.product.Product_Name, 'iPhone 16');
});

test('authenticated create/edit preserve custom columns and reject stale writes', () => {
  const f = fixture(); f.context.setupAdmin();
  let result = f.post({ action: 'upsertProduct', createOnly: true, product: product() });
  assert.equal(result.ok, true);
  f.rows[0].push('Private cost'); f.rows[1].push('=100+5');
  let record = f.call('listProducts_').products[0];
  result = f.post({ action: 'upsertProduct', product: { ...record, Product_Name: 'Updated phone' } });
  assert.equal(result.ok, true);
  assert.equal(result.product.Product_Name, 'Updated phone');
  assert.equal(f.rows[1].at(-1), '=100+5');
  const stale = f.post({ action: 'upsertProduct', product: record });
  assert.equal(stale.ok, false); assert.match(stale.error, /changed since/);
  assert.equal(f.call('publicCatalog_').products[0]['Private cost'], undefined);
});

test('wrong passwords, wrong spreadsheet and unauthenticated mutations cannot write', () => {
  const f = fixture(); f.context.setupAdmin(); const before = JSON.stringify(f.rows);
  for (const extra of [{ accessKey: '' }, { accessKey: 'wrong' }, { spreadsheetId: 'old-sheet' }]) {
    assert.equal(f.post({ action: 'upsertProduct', createOnly: true, product: product(), ...extra }).ok, false);
  }
  assert.equal(JSON.stringify(f.rows), before);
});

test('archive/restore retain admin records and update public visibility', () => {
  const f = fixture(); f.context.setupAdmin(); f.call('upsertProduct_', product(), true);
  let record = f.call('listProducts_').products[0];
  let result = f.post({ action: 'setProductStatuses', products: [record], status: 'Archived' });
  assert.equal(result.ok, true); assert.equal(f.call('listProducts_').products.length, 1);
  assert.equal(f.call('publicCatalog_').products.length, 0);
  record = result.products[0];
  result = f.post({ action: 'setProductStatuses', products: [record], status: 'Active' });
  assert.equal(result.ok, true); assert.equal(f.call('publicCatalog_').products.length, 1);
});

test('bulk changes validate every revision before any write', () => {
  const f = fixture(); f.context.setupAdmin(); f.call('upsertProduct_', product(), true); f.call('upsertProduct_', product('QRSTUVWXYZABCDEF'), true);
  const items = f.call('listProducts_').products; items[1]._revision = 'stale';
  const before = JSON.stringify(f.rows);
  const result = f.post({ action: 'setProductStatuses', products: items, status: 'Draft' });
  assert.equal(result.ok, false); assert.equal(JSON.stringify(f.rows), before);
});

test('invalid pricing, fractional stock and duplicate IDs are rejected before writing', () => {
  const f = fixture(); f.context.setupAdmin();
  for (const variant of [{ price: 'abc' }, { price: -1 }, { price: 100, discountPrice: 100 }, { stockQty: 1.5 }]) {
    const result = f.post({ action: 'upsertProduct', createOnly: true, product: { ...product(), variants: [variant] } });
    assert.equal(result.ok, false); assert.equal(f.rows.length, 1);
  }
  f.call('upsertProduct_', product(), true);
  assert.equal(f.post({ action: 'upsertProduct', createOnly: true, product: product() }).ok, false);
});

test('unknown stock remains unknown and zero stock is retained', () => {
  const f = fixture(); f.context.setupAdmin();
  let result = f.call('upsertProduct_', { ...product(), variants: [{ price: 100, stockQty: 0 }, { price: 200, stockQty: '' }] }, true);
  assert.equal(result.product.Stock_Qty, null);
  result = f.call('upsertProduct_', { ...result.product, variants: [{ price: 100, stockQty: 0 }] }, false);
  assert.equal(result.product.Stock_Qty, 0);
});

test('saving an unknown condition does not relabel the device as brand new', () => {
  const f = fixture(); f.context.setupAdmin();
  const result = f.call('upsertProduct_', { ...product(), Condition: '' }, true);
  assert.equal(result.product.Condition, '');
});

test('unrecognised sheet and malformed JSON fail without clearing data', () => {
  const f = fixture(); f.rows.push(['Customer', 'Telephone'], ['Someone', '123']);
  const before = JSON.stringify(f.rows);
  assert.throws(() => f.context.setupAdmin(), /unrecognised/); assert.equal(JSON.stringify(f.rows), before);
  assert.throws(() => f.call('parseJson_', '{broken'), /Invalid Data/);
});

test('image upload uses the supplied folder even with stale properties', () => {
  const f = fixture(); f.context.setupAdmin();
  f.properties.set('IMAGE_FOLDER_ID', 'old-folder');
  let uploaded = false;
  f.context.Utilities = { base64Decode: () => [1, 2, 3], newBlob: (bytes, type, name) => ({ bytes, type, name }) };
  f.context.DriveApp = {
    Access: { ANYONE_WITH_LINK: 'link' }, Permission: { VIEW: 'view' },
    getFolderById(id) {
      assert.equal(id, '1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M');
      return { createFile(blob) {
        assert.equal(blob.type, 'image/png'); uploaded = true;
        return { getId: () => 'image-id', setSharing: (access, permission) => { assert.equal(access, 'link'); assert.equal(permission, 'view'); } };
      } };
    },
  };
  const result = f.call('uploadImage_', { data: 'AQID', mimeType: 'image/png', name: 'phone.png', productId: 'ABCDEFGHIJKLMNOP' });
  assert.equal(uploaded, true); assert.equal(result.ok, true);
  assert.match(result.thumbnailUrl, /image-id/);
});

test('trusted-device tokens authorize edits, renew and are revoked by logout', () => {
  const f = fixture(); f.context.setupAdmin();
  const login = f.post({ action: 'authenticate', remember: true });
  assert.equal(login.version, 7);
  assert.match(login.sessionToken, /^laaba_session_/);
  assert.ok(login.expiresAt > Date.now() + 89 * 86400000);
  const credential = { accessKey: '', sessionToken: login.sessionToken };
  assert.equal(f.post({ action: 'upsertProduct', createOnly: true, product: product(), ...credential }).ok, true);
  assert.equal(f.post({ action: 'authenticate', ...credential }).sessionToken, login.sessionToken);
  assert.equal(f.post({ action: 'logout', ...credential }).ok, true);
  const denied = f.post({ action: 'listProducts', ...credential });
  assert.equal(denied.ok, false); assert.equal(denied.code, 'AUTH_REQUIRED');
});

test('password changes and expired sessions require a fresh login', () => {
  const f = fixture(); f.context.setupAdmin();
  const login = f.post({ action: 'authenticate', remember: false });
  assert.ok(login.expiresAt < Date.now() + 13 * 3600000);
  const key = 'ADMIN_SESSION_' + f.context.hash_(login.sessionToken);
  const record = JSON.parse(f.properties.get(key));
  f.properties.set(key, JSON.stringify({ ...record, expiresAt: Date.now() - 1000 }));
  assert.equal(f.post({ action: 'listProducts', sessionToken: login.sessionToken }).code, 'AUTH_REQUIRED');
  const other = f.post({ action: 'authenticate', remember: true });
  f.properties.set('ADMIN_PASSWORD_HASH', f.context.hash_('a-new-shop-password'));
  assert.equal(f.post({ action: 'listProducts', sessionToken: other.sessionToken }).code, 'AUTH_REQUIRED');
  assert.equal(f.post({ action: 'authenticate', accessKey: 'a-new-shop-password' }).ok, true);
});
