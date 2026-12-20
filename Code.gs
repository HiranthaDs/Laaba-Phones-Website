/**
 * Laaba Phones product administration API for Google Sheets.
 *
 * SETUP
 * 1. Open the product spreadsheet, then Extensions > Apps Script.
 * 2. Replace Code.gs with this file.
 * 3. Set ADMIN_PASSWORD in Project Settings > Script properties (12+ characters).
 * 4. The new spreadsheet and shared image folder are already configured below.
 * 5. Run setupAdmin() once and approve Sheets and Drive permissions.
 * 6. Deploy > New deployment > Web app. Execute as: Me. Access: Anyone.
 * 7. Put the /exec URL in VITE_GOOGLE_APPS_SCRIPT_URL.
 *
 * The first spreadsheet tab uses this compact layout:
 * Product_ID | Data(json) | Description | Image_URL1 ... Image_URL8 | Timestampup
 *
 * Product name, brand, category, product type, options, price, stock and status
 * live inside Data(json). New IDs are 16 random uppercase letters. Price, images,
 * stock and all other details are optional.
 * Card-payment and audit-log data are never collected or written.
 */

var SETUP_SPREADSHEET_ID = '1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8';
var SETUP_IMAGE_FOLDER_ID = '1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M';
// Empty selects the FIRST tab, matching the supplied CSV URL without a gid.
// Set a tab name only if you also publish that tab for the website CSV.
var PRODUCT_SHEET_NAME = '';
var API_VERSION = 7;
var FIVE_SPACES = '     ';

var PRODUCT_HEADERS = [
  'Product_ID', 'Data(json)', 'Description',
  'Image_URL1', 'Image_URL2', 'Image_URL3', 'Image_URL4',
  'Image_URL5', 'Image_URL6', 'Image_URL7', 'Image_URL8', 'Timestampup'
];

var LEGACY_DATA_FIELDS = [
  'Product_Name', 'Product_Type', 'Category', 'Brand', 'SKU', 'Model_Number',
  'Condition', 'Warranty', 'Status', 'Stock_Qty', 'Price', 'Discount_Price',
  'Featured', 'Highlights', 'Display_Details', 'Performance_Details',
  'Camera_Details', 'Battery_Details', 'Connectivity_Details', 'In_The_Box',
  'GSM_Arena_URL', 'Battery_Health', 'Repair_History', 'Included_Accessories'
];

function setupAdmin() {
  var properties = PropertiesService.getScriptProperties();
  var password = properties.getProperty('ADMIN_PASSWORD');
  if (password && password.length < 12) throw new Error('Use an ADMIN_PASSWORD of at least 12 characters.');
  if (!password && !properties.getProperty('ADMIN_PASSWORD_HASH')) throw new Error('Add ADMIN_PASSWORD in Project Settings > Script properties, then run setupAdmin.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    // Validate access using the Google account that will run the deployment.
    var imageFolder = DriveApp.getFolderById(SETUP_IMAGE_FOLDER_ID);
    imageFolder.getName();
    var sheet = productSheet_();
    ensureHeaders_(sheet);
    if (password) {
      properties.setProperty('ADMIN_PASSWORD_HASH', hash_(password));
      properties.deleteProperty('ADMIN_PASSWORD');
    }
    // Replace any folder retained from the previous deployment.
    properties.setProperty('IMAGE_FOLDER_ID', SETUP_IMAGE_FOLDER_ID);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, sheet.getLastColumn()).setFontWeight('bold').setBackground('#e8eddf');
    Logger.log('Ready. Sheet: ' + sheet.getName() + ' (gid ' + sheet.getSheetId() + '). Existing rows and columns preserved.');
  } finally { lock.releaseLock(); }
}

function doGet(event) {
  try {
    var action = cleanText_(event && event.parameter ? event.parameter.action : '');
    if (action === 'catalog') return json_(publicCatalog_());
    return json_({ ok: true, service: 'Laaba Phones catalog admin', version: API_VERSION, spreadsheetId: SETUP_SPREADSHEET_ID });
  } catch (error) { return json_({ ok: false, error: error.message }); }
}

function doPost(event) {
  try {
    if (!event || !event.postData || !event.postData.contents) throw new Error('Request body is missing.');
    var request = JSON.parse(event.postData.contents);
    if (request.spreadsheetId !== SETUP_SPREADSHEET_ID) throw new Error('This website is connected to a different spreadsheet. Update the deployment URL.');
    var session = requireAdminSession_(request);
    if (request.action === 'authenticate') {
      var login = session ? renewAdminSession_(request.sessionToken, session) : createAdminSession_(request.remember === true);
      return json_({ ok: true, authenticated: true, version: API_VERSION, spreadsheetId: SETUP_SPREADSHEET_ID, sessionToken: login.token, expiresAt: login.expiresAt });
    }
    if (request.action === 'logout') {
      if (request.sessionToken) PropertiesService.getScriptProperties().deleteProperty('ADMIN_SESSION_' + hash_(request.sessionToken));
      return json_({ ok: true });
    }
    if (request.action === 'listProducts') return json_(listProducts_());
    if (request.action === 'uploadImage') return json_(uploadImage_(request.file));
    if (request.action === 'upsertProduct') return json_(upsertProduct_(request.product, request.createOnly === true));
    if (request.action === 'setProductStatuses') return json_(setProductStatuses_(request.products, request.status));
    throw new Error('Unknown action.');
  } catch (error) {
    return json_({ ok: false, error: error && error.message ? error.message : String(error), code: error.code || '' });
  }
}

function listProducts_() {
  var sheet = productSheet_();
  var headers = ensureHeaders_(sheet);
  if (sheet.getLastRow() < 2) return { ok: true, products: [], count: 0, sheet: sheet.getName(), spreadsheetId: SETUP_SPREADSHEET_ID, version: API_VERSION };
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();
  var products = rows.map(function (row) {
    var flat = rowObject_(headers, row);
    var structured = parseJson_(flat['Data(json)']);
    // Match the browser CSV loader: flat legacy fields remain usable, while
    // structured JSON takes precedence when both versions are present.
    var product = Object.assign({}, flat, structured);
    delete product['Data(json)'];
    product.Product_ID = cleanText_(flat.Product_ID || structured.Product_ID);
    product.Description = cleanText_(flat.Description || structured.Description);
    product.images = [];
    for (var index = 1; index <= 8; index += 1) {
      if (flat['Image_URL' + index]) product.images.push(flat['Image_URL' + index]);
    }
    product.Image_URL1 = product.images[0] || '';
    product.variants = Array.isArray(structured.variants) ? structured.variants : [];
    product.category = product.Category || product.Product_Type || 'Other';
    product.Timestampup = cleanText_(flat.Timestampup || flat.Timestamp || structured.Timestampup || structured.Timestamp);
    product.Timestamp = product.Timestampup;
    product._revision = hash_(JSON.stringify(row));
    product.Status = cleanText_(product.Status) || 'Active';
    product.Stock_Qty = optionalNumber_(product.Stock_Qty, true, 'Stock');
    return product;
  }).filter(function (product) { return product.Product_ID && product.Product_Name; });
  return { ok: true, products: products, count: products.length, sheet: sheet.getName(), spreadsheetId: SETUP_SPREADSHEET_ID, version: API_VERSION };
}

function publicCatalog_() {
  var result = listProducts_();
  var products = result.products.filter(function (product) {
    var status = cleanText_(product.Status).toLowerCase();
    return !/(?:inactive|hidden|deleted|draft|disabled|archived)/.test(status);
  });
  products.forEach(function (product) {
    delete product._revision;
    Object.keys(product).forEach(function (key) {
      if (LEGACY_DATA_FIELDS.indexOf(key) === -1 && PRODUCT_HEADERS.indexOf(key) === -1 && ['images', 'variants', 'detailSections', 'category', 'Timestamp'].indexOf(key) === -1) delete product[key];
    });
  });
  return { ok: true, products: products, count: products.length, version: API_VERSION, sheet: result.sheet, spreadsheetId: SETUP_SPREADSHEET_ID };
}

function upsertProduct_(input, createOnly) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Product data is missing.');
  var product = stripUnsupported_(cleanDeep_(input));
  var id = cleanText_(product.Product_ID);
  var name = cleanText_(product.Product_Name);
  var brand = cleanText_(product.Brand);
  var category = cleanText_(product.Category);
  var productType = cleanText_(product.Product_Type);
  if (!id) throw new Error('Product ID is required.');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,119}$/.test(id)) throw new Error('Product ID must use 2-120 letters, numbers, dots, dashes or underscores.');
  if (!name) throw new Error('Product name is required.');
  if (!brand) throw new Error('Brand is required.');
  if (!category) throw new Error('Category is required.');
  if (!productType) throw new Error('Product type is required.');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = productSheet_();
    var headers = ensureHeaders_(sheet);
    var idColumn = headers.indexOf('Product_ID') + 1;
    var rowNumber = findProductRow_(sheet, idColumn, id);
    if (createOnly && rowNumber !== 0) throw new Error('This random Product ID already exists. Generate a new ID and try again.');
    var isNew = rowNumber === 0;
    if (!createOnly && isNew) throw new Error('Product no longer exists. Refresh the inventory before editing.');
    var previous = isNew ? [] : sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
    if (!isNew) requireRevision_(previous, input._revision);
    var previousData = isNew ? {} : parseJson_(previous[headers.indexOf('Data(json)')]);
    if (isNew && !/^[A-Z]{16}$/.test(id)) throw new Error('A new Product ID must contain exactly 16 random uppercase letters.');
    if (isNew) rowNumber = Math.max(sheet.getLastRow() + 1, 2);
    var images = Array.isArray(product.images) ? product.images.slice(0, 8).map(safeUrl_).filter(Boolean) : [];
    var variants = normalizeVariants_(product.variants);
    var pricedVariants = variants.filter(function (variant) { return variant.price > 0; });
    var cheapest = pricedVariants.reduce(function (best, variant) {
      var current = variant.discountPrice || variant.price;
      var bestCurrent = best ? best.discountPrice || best.price : Number.POSITIVE_INFINITY;
      return current < bestCurrent ? variant : best;
    }, null);
    var stockKnown = variants.length > 0 && variants.every(function (variant) { return variant.stockQty !== null; });
    var stockTotal = stockKnown ? variants.reduce(function (total, variant) { return total + (variant.stockQty || 0); }, 0) : null;
    var data = Object.assign({}, previousData, {
      Product_Name: name,
      Product_Type: productType,
      Category: category,
      Brand: brand,
      SKU: cleanText_(product.SKU),
      Model_Number: cleanText_(product.Model_Number),
      Condition: cleanText_(product.Condition),
      Warranty: cleanText_(product.Warranty),
      Status: validStatus_(product.Status),
      Stock_Qty: stockTotal,
      Price: cheapest ? cheapest.price : 0,
      Discount_Price: cheapest ? cheapest.discountPrice : 0,
      Featured: cleanText_(product.Featured),
      Highlights: cleanText_(product.Highlights),
      Display_Details: cleanText_(product.Display_Details),
      Performance_Details: cleanText_(product.Performance_Details),
      Camera_Details: cleanText_(product.Camera_Details),
      Battery_Details: cleanText_(product.Battery_Details),
      Connectivity_Details: cleanText_(product.Connectivity_Details),
      In_The_Box: cleanText_(product.In_The_Box),
      GSM_Arena_URL: cleanText_(product.GSM_Arena_URL),
      detailSections: Array.isArray(product.detailSections) ? product.detailSections : [],
      variants: variants
    });
    var record = {
      Product_ID: id,
      'Data(json)': JSON.stringify(stripUnsupported_(cleanDeep_(data))),
      Description: cleanText_(product.Description),
      Timestampup: new Date().toISOString()
    };
    for (var imageIndex = 0; imageIndex < 8; imageIndex += 1) {
      record['Image_URL' + (imageIndex + 1)] = images[imageIndex] || '';
    }
    // Update owned cells only; retain custom columns, notes and formulas.
    writeProductRecord_(sheet, rowNumber, headers, record);
    SpreadsheetApp.flush();
    return {
      ok: true,
      action: isNew ? 'created' : 'updated',
      productId: id,
      row: rowNumber,
      sheet: sheet.getName(),
      timestamp: record.Timestampup,
      product: listProducts_().products.filter(function (item) { return item.Product_ID === id; })[0]
    };
  } finally {
    lock.releaseLock();
  }
}

function normalizeVariants_(input) {
  if (!Array.isArray(input)) return [];
  return input.map(function (item, index) {
    item = item || {};
    var price = optionalNumber_(item.price, false, 'Option ' + (index + 1) + ' price');
    var discountPrice = optionalNumber_(item.discountPrice, false, 'Option ' + (index + 1) + ' offer price');
    if (!price && discountPrice) { price = discountPrice; discountPrice = 0; }
    if (price > 0 && discountPrice >= price) throw new Error('Option ' + (index + 1) + ' offer price must be lower than its regular price.');
    var stockQty = optionalNumber_(item.stockQty, true, 'Option ' + (index + 1) + ' stock');
    return {
      ram: cleanText_(item.ram),
      rom: cleanText_(item.rom),
      color: normalizeColours_(item.color),
      sku: cleanText_(item.sku),
      price: price,
      discountPrice: discountPrice,
      stockQty: stockQty
    };
  }).filter(function (variant) {
    return Boolean(variant.ram || variant.rom || variant.color || variant.sku || variant.price || variant.discountPrice || variant.stockQty !== null);
  });
}

function writeProductRecord_(sheet, rowNumber, headers, record) {
  var values = {};
  Object.keys(record).forEach(function (key) {
    values[key] = safeCell_(record[key]);
    if (typeof values[key] === 'string' && values[key].length > 49000) throw new Error('Product data is too long for a sheet cell. Shorten the description or reduce the number of options.');
  });
  if (rowNumber > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), rowNumber - sheet.getMaxRows());
  // The standard layout is one write. Custom columns remain untouched.
  var start = 0;
  var block = [];
  for (var index = 0; index <= headers.length; index += 1) {
    if (index < headers.length && Object.prototype.hasOwnProperty.call(values, headers[index])) {
      if (!block.length) start = index + 1;
      block.push(values[headers[index]]);
    } else if (block.length) {
      sheet.getRange(rowNumber, start, 1, block.length).setValues([block]);
      block = [];
    }
  }
}

function validStatus_(value) {
  var status = cleanText_(value) || 'Active';
  if (['Active', 'Draft', 'Out of stock', 'Archived', 'Inactive', 'Hidden'].indexOf(status) === -1) throw new Error('Choose a valid publishing status.');
  return status;
}

function requireRevision_(row, revision) {
  if (!revision || revision !== hash_(JSON.stringify(row))) throw new Error('This product changed since you opened it. Close the editor, refresh inventory, and try again.');
}

function setProductStatuses_(items, status) {
  status = validStatus_(status);
  if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Select between 1 and 50 products.');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = productSheet_();
    var headers = ensureHeaders_(sheet);
    var seen = {};
    // Validate the entire selection before writing any changes.
    var changes = items.map(function (item) {
      var id = cleanText_(item.Product_ID);
      if (seen[id]) throw new Error('A product was selected twice.');
      seen[id] = true;
      var rowNumber = findProductRow_(sheet, headers.indexOf('Product_ID') + 1, id);
      if (!rowNumber) throw new Error('Product no longer exists. Refresh inventory.');
      var row = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
      requireRevision_(row, item._revision);
      var data = parseJson_(row[headers.indexOf('Data(json)')]);
      data.Status = status;
      return { row: rowNumber, data: data };
    });
    changes.forEach(function (change) {
      sheet.getRange(change.row, headers.indexOf('Data(json)') + 1).setValue(JSON.stringify(change.data));
      sheet.getRange(change.row, headers.indexOf('Timestampup') + 1).setValue(new Date().toISOString());
    });
    SpreadsheetApp.flush();
    return { ok: true, products: listProducts_().products.filter(function (product) { return seen[product.Product_ID]; }) };
  } finally { lock.releaseLock(); }
}

function uploadImage_(input) {
  if (!input || !input.data) throw new Error('Image data is missing.');
  var allowed = ['image/jpeg', 'image/png', 'image/webp'];
  var mimeType = cleanText_(input.mimeType).toLowerCase();
  if (allowed.indexOf(mimeType) === -1) throw new Error('Only JPG, PNG and WebP images are allowed.');
  if (String(input.data).length > 7 * 1024 * 1024) throw new Error('The encoded image is too large. Use an image under 5 MB.');
  var folderId = SETUP_IMAGE_FOLDER_ID;
  if (!folderId) throw new Error('The Google Drive image folder is not configured.');
  var originalName = cleanText_(input.name) || 'product-image';
  var extension = mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg';
  var baseName = originalName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'image';
  var productId = cleanText_(input.productId).replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 50) || 'PRODUCT';
  var fileName = productId + '-' + new Date().getTime() + '-' + baseName + extension;
  var bytes = Utilities.base64Decode(String(input.data));
  if (bytes.length > 5 * 1024 * 1024) throw new Error('The image is larger than 5 MB.');
  var file = DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes, mimeType, fileName));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (error) { file.setTrashed(true); throw new Error('Google Drive could not make the image public. Check your Drive sharing permissions.'); }
  return {
    ok: true,
    fileId: file.getId(),
    name: fileName,
    url: 'https://drive.google.com/file/d/' + file.getId() + '/view?usp=sharing',
    thumbnailUrl: 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600'
  };
}

function productSheet_() {
  var spreadsheet = SpreadsheetApp.openById(SETUP_SPREADSHEET_ID);
  var sheet = PRODUCT_SHEET_NAME ? spreadsheet.getSheetByName(PRODUCT_SHEET_NAME) : spreadsheet.getSheets()[0];
  if (!sheet) throw new Error('The configured product tab does not exist. Check PRODUCT_SHEET_NAME.');
  return sheet;
}

function ensureHeaders_(sheet) {
  var lastColumn = sheet.getLastColumn();
  var headers = lastColumn ? sheet.getRange(1, 1, 1, lastColumn).getDisplayValues()[0].map(cleanText_) : [];
  var changed = false;
  var nonempty = headers.filter(Boolean);
  if (nonempty.length && headers.indexOf('Product_ID') === -1) throw new Error('The first tab has an unrecognised layout. Set PRODUCT_SHEET_NAME to the product tab; no data was changed.');
  if (nonempty.some(function (header, index) { return nonempty.indexOf(header) !== index; })) throw new Error('Duplicate column names found. Correct the sheet headers first.');
  if (!headers.some(Boolean)) {
    headers = PRODUCT_HEADERS.slice();
    changed = true;
  } else {
    PRODUCT_HEADERS.forEach(function (header) {
      if (headers.indexOf(header) === -1) {
        headers.push(header);
        changed = true;
      }
    });
  }
  if (changed) {
    if (headers.length > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), headers.length - sheet.getMaxColumns());
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  if (sheet.getFrozenRows() < 1) sheet.setFrozenRows(1);
  return headers;
}

function findProductRow_(sheet, idColumn, id) {
  if (idColumn < 1 || sheet.getLastRow() < 2) return 0;
  var matches = sheet.getRange(2, idColumn, sheet.getLastRow() - 1, 1).createTextFinder(id).matchEntireCell(true).matchCase(true).useRegularExpression(false).findAll();
  if (matches.length > 1) throw new Error('Duplicate Product ID found in the sheet: ' + id);
  return matches.length ? matches[0].getRow() : 0;
}

function requireAccess_(provided) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD_HASH');
  if (!expected) throw new Error('Admin access is not configured. Run setupAdmin first.');
  var actual = hash_(String(provided || ''));
  var mismatch = expected.length === actual.length ? 0 : 1;
  var length = Math.max(expected.length, actual.length);
  for (var index = 0; index < length; index += 1) mismatch |= (expected.charCodeAt(index % expected.length) || 0) ^ (actual.charCodeAt(index % Math.max(actual.length, 1)) || 0);
  if (mismatch !== 0) throw new Error('The admin access key is incorrect.');
}

// Only opaque device tokens are returned to the browser. Password changes revoke
// all sessions; signing out revokes the current device. Active trusted devices
// renew their 90-day window without asking staff for the password each morning.
function requireAdminSession_(request) {
  if (!request.sessionToken) { requireAccess_(request.accessKey); return null; }
  var properties = PropertiesService.getScriptProperties();
  var key = 'ADMIN_SESSION_' + hash_(request.sessionToken);
  var record;
  try { record = JSON.parse(properties.getProperty(key) || 'null'); } catch (ignored) { record = null; }
  if (!record || record.expiresAt <= Date.now() || record.passwordVersion !== properties.getProperty('ADMIN_PASSWORD_HASH')) {
    properties.deleteProperty(key);
    var error = new Error('This device needs to sign in again. Your access may have expired or the password was changed.');
    error.code = 'AUTH_REQUIRED';
    throw error;
  }
  return record;
}

function createAdminSession_(remember) {
  var properties = PropertiesService.getScriptProperties();
  var all = properties.getProperties();
  Object.keys(all).filter(function (key) { return key.indexOf('ADMIN_SESSION_') === 0; }).forEach(function (key) {
    try { if (JSON.parse(all[key]).expiresAt <= Date.now()) properties.deleteProperty(key); }
    catch (ignored) { properties.deleteProperty(key); }
  });
  var token = 'laaba_session_' + Utilities.getUuid() + Utilities.getUuid();
  return renewAdminSession_(token, { remember: remember, passwordVersion: properties.getProperty('ADMIN_PASSWORD_HASH') });
}

function renewAdminSession_(token, record) {
  record.expiresAt = Date.now() + (record.remember ? 90 * 24 : 12) * 60 * 60 * 1000;
  PropertiesService.getScriptProperties().setProperty('ADMIN_SESSION_' + hash_(token), JSON.stringify(record));
  return { token: token, expiresAt: record.expiresAt };
}

function hash_(value) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(value), Utilities.Charset.UTF_8);
  return bytes.map(function (byte) { var normalized = byte < 0 ? byte + 256 : byte; return ('0' + normalized.toString(16)).slice(-2); }).join('');
}

function rowObject_(headers, row) {
  var output = {};
  headers.forEach(function (header, index) { if (header) output[header] = row[index]; });
  return output;
}

function parseJson_(value) {
  try {
    var parsed = value ? JSON.parse(String(value)) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Expected a product object.');
    return parsed;
  } catch (ignored) { throw new Error('Invalid Data(json) in the sheet. Correct the JSON before editing this inventory.'); }
}

function normalizeColours_(value) {
  var seen = {};
  return cleanText_(value).split(',').map(function (item) { return cleanText_(item); }).filter(function (item) {
    var key = item.toLowerCase();
    if (!item || seen[key]) return false;
    seen[key] = true;
    return true;
  }).join(', ');
}

function optionalNumber_(value, integerOnly, label) {
  if (value === '' || value === null || value === undefined) return null;
  var text = String(value).trim().replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error(label + ' must be a valid non-negative number.');
  var parsed = Number(text);
  if (!isFinite(parsed) || parsed < 0) throw new Error(label + ' must be a valid non-negative number.');
  if (integerOnly && parsed !== Math.floor(parsed)) throw new Error(label + ' must be a whole number.');
  return integerOnly ? Math.floor(parsed) : parsed;
}

function stripUnsupported_(value) {
  if (Array.isArray(value)) return value.map(stripUnsupported_);
  if (value && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
    var output = {};
    Object.keys(value).forEach(function (key) {
      if (/^(?:cardAmount|Card_Amount|Koko_Amount)$/i.test(key)) return;
      output[key] = stripUnsupported_(value[key]);
    });
    return output;
  }
  return value;
}

function cleanDeep_(value) {
  if (typeof value === 'string') return cleanText_(value);
  if (Array.isArray(value)) return value.map(cleanDeep_);
  if (value && typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
    var output = {};
    Object.keys(value).forEach(function (key) { output[cleanText_(key)] = cleanDeep_(value[key]); });
    return output;
  }
  return value;
}

function cleanText_(value) {
  return String(value == null ? '' : value).replace(/\r\n|\r|\n/g, FIVE_SPACES).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
}

function safeUrl_(value) {
  var url = cleanText_(value);
  if (!url) return '';
  if (!/^https:\/\//i.test(url)) throw new Error('Image URLs must start with https://');
  return url;
}

function safeCell_(value) {
  if (value instanceof Date || typeof value === 'number') return value;
  if (value === null || value === undefined) return '';
  var text = cleanText_(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function json_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

/** Optional: keep generated product HTML in sync with edits made in Sheets or Admin.
 * Set SEO_DEPLOY_HOOK_URL in Script Properties (never in VITE_ variables), then
 * run setupSeoRefresh once. This installs a check every 15 minutes.
 */
function setupSeoRefresh() {
  var properties = PropertiesService.getScriptProperties();
  if (!/^https:\/\//.test(properties.getProperty('SEO_DEPLOY_HOOK_URL') || '')) {
    throw new Error('Set a private HTTPS SEO_DEPLOY_HOOK_URL in Script Properties first.');
  }
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'refreshSeoIfCatalogChanged') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('refreshSeoIfCatalogChanged').timeBased().everyMinutes(15).create();
  refreshSeoIfCatalogChanged();
}

function refreshSeoIfCatalogChanged() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var properties = PropertiesService.getScriptProperties();
    var hook = properties.getProperty('SEO_DEPLOY_HOOK_URL');
    if (!hook) return;
    var digest = hash_(JSON.stringify(publicCatalog_().products));
    var lastBuild = Number(properties.getProperty('SEO_LAST_BUILD_AT') || 0);
    if (digest === properties.getProperty('SEO_CATALOG_HASH') && Date.now() - lastBuild < 86400000) return;
    var response = UrlFetchApp.fetch(hook, { method: 'post', muteHttpExceptions: true });
    var status = response.getResponseCode();
    if (status < 200 || status >= 300) throw new Error('SEO deploy hook returned HTTP ' + status);
    properties.setProperty('SEO_CATALOG_HASH', digest);
    properties.setProperty('SEO_LAST_BUILD_AT', String(Date.now()));
  } finally {
    lock.releaseLock();
  }
}
