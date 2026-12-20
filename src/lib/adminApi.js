import { CONFIG } from '../config';

export const SHEET_SPACE = '     ';

export function sheetSafeText(value) {
  return String(value ?? '')
    .replace(/\r\n|\r|\n/g, SHEET_SPACE)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
}

function sanitizeDeep(value) {
  if (typeof value === 'string') return sheetSafeText(value);
  if (Array.isArray(value)) return value.map(sanitizeDeep);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitizeDeep(item)]));
  }
  return value;
}

async function request(action, accessKey, data = {}) {
  if (!CONFIG.adminApiUrl) throw new Error('The new admin connection is awaiting deployment. Deploy Code.gs and connect the new web app URL.');
  if (!accessKey) throw new Error('Enter the admin password.');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60000);
  try {
    const response = await fetch(CONFIG.adminApiUrl, {
      method: 'POST', redirect: 'follow', signal: controller.signal,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...(accessKey.startsWith('laaba_session_') ? { sessionToken: accessKey } : { accessKey }), spreadsheetId: CONFIG.spreadsheetId, ...data }),
    });
    if (!response.ok) throw new Error('The admin service returned HTTP ' + response.status + '.');
    let result;
    try { result = await response.json(); }
    catch { throw new Error('The deployment did not return JSON. Check that the web app allows access to Anyone.'); }
    if (!result.ok) { const error = new Error(result.error || 'The request could not be completed.'); error.code = result.code; throw error; }
    return result;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The request timed out. Refresh inventory to check whether it saved before trying again.');
    throw error;
  } finally { clearTimeout(timeout); }
}

export async function saveProductToSheet(product, accessKey, createOnly = false) {
  return request('upsertProduct', accessKey, { createOnly, product: sanitizeDeep(product) });
}

export async function authenticateAdmin(accessKey, remember = false) {
  const result = await request('authenticate', accessKey, { remember });
  if (![6, 7].includes(result.version) || result.spreadsheetId !== CONFIG.spreadsheetId) {
    throw new Error('This is an old deployment. Connect the new Code.gs deployment for the new spreadsheet.');
  }
  return result;
}

export const revokeAdminSession = accessKey => request('logout', accessKey);

export async function fetchAdminProducts(accessKey) {
  const result = await request('listProducts', accessKey);
  if (!Array.isArray(result.products) || result.spreadsheetId !== CONFIG.spreadsheetId) throw new Error('The inventory response does not match the new spreadsheet.');
  return result.products;
}

export async function setProductStatuses(products, status, accessKey) {
  return request('setProductStatuses', accessKey, {
    status, products: products.map(({ Product_ID, _revision }) => ({ Product_ID, _revision })),
  });
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.readAsDataURL(file);
  });
}

export async function uploadProductImage(file, accessKey, productId = 'PRODUCT') {
  if (!CONFIG.adminApiUrl) throw new Error('Connect VITE_GOOGLE_APPS_SCRIPT_URL before uploading images.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file?.type)) throw new Error('Upload a JPG, PNG or WebP image.');
  if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} is larger than 5 MB.`);
  const data = await readImageFile(file);
  return request('uploadImage', accessKey, { file: { name: file.name, mimeType: file.type, data, productId } });
}

export async function archiveProductInSheet(product, accessKey) {
  return setProductStatuses([product], 'Archived', accessKey);
}
