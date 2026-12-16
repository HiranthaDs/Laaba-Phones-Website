import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import Papa from 'papaparse';
import { loadEnv } from 'vite';
import { CONFIG } from '../src/config.js';
import { isVisibleProduct, normalizeCatalogRow } from '../src/lib/catalog.js';

const ROOT = process.cwd();
const CACHE_PATH = resolve(ROOT, '.seo-cache', 'catalog.json');
const env = loadEnv('production', ROOT, 'VITE_');
const API_URL = env.VITE_GOOGLE_APPS_SCRIPT_URL || CONFIG.adminApiUrl;
const CSV_URL = env.VITE_GOOGLE_SHEET_CSV_URL || CONFIG.csvUrl;

const looksLikeTestData = (product) => /(^|[-_\s])(test|sample|dummy)([-_\s]|$)/i.test(
  `${product.Product_ID} ${product.Product_Name}`,
);

export function brandSlug(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
}

export function validDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? '' : date.toISOString().slice(0, 10);
}

function normalizeRows(rows) {
  const products = [];
  const seen = new Set();
  for (const [index, row] of rows.entries()) {
    if (!row || typeof row !== 'object') continue;
    const product = normalizeCatalogRow(row, index);
    if (!isVisibleProduct(product) || looksLikeTestData(product) || seen.has(product.Product_ID)) continue;
    seen.add(product.Product_ID);
    products.push(product);
  }
  return products;
}

async function fetchApiCatalog() {
  if (!API_URL) throw new Error('new Apps Script deployment is not connected yet');
  const url = new URL(API_URL);
  url.searchParams.set('action', 'catalog');
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`catalog API returned HTTP ${response.status}`);
  const payload = await response.json();
  if (!payload.ok || payload.spreadsheetId !== CONFIG.spreadsheetId || !Array.isArray(payload.products)) throw new Error('catalog API does not match the new spreadsheet');
  const rows = payload.products;
  const products = normalizeRows(rows);
  return products;
}

async function fetchCsvCatalog() {
  const response = await fetch(CSV_URL, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`published CSV returned HTTP ${response.status}`);
  const text = await response.text();
  if (!text.trim()) return [];
  if (/^\s*</.test(text)) throw new Error('published CSV returned HTML');
  const parsed = Papa.parse(text, { header: true, skipEmptyLines: 'greedy' });
  const fatal = parsed.errors?.find((error) => error.type === 'Quotes' || error.code === 'UndetectableDelimiter');
  if (fatal) throw new Error(fatal.message);
  const products = normalizeRows(parsed.data || []);
  if (!parsed.meta.fields?.includes('Product_ID')) throw new Error('published CSV does not contain product columns');
  return products;
}

export async function loadBuildCatalog({ allowCache = false } = {}) {
  const errors = [];
  try {
    const products = await fetchApiCatalog();
    return { products, source: 'Apps Script catalog API', fetchedAt: new Date().toISOString() };
  } catch (error) {
    errors.push(error.message);
  }
  try {
    const products = await fetchCsvCatalog();
    return { products, source: 'published Google Sheet CSV', fetchedAt: new Date().toISOString() };
  } catch (error) {
    errors.push(error.message);
  }
  if (allowCache) {
    try {
      const cached = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
      if (cached?.spreadsheetId === CONFIG.spreadsheetId && Array.isArray(cached?.products) && Date.now() - Date.parse(cached.fetchedAt) < 86_400_000) {
        console.warn(`Catalog SEO: live sources failed; reusing the last successful build (${errors.join('; ')}).`);
        return { products: cached.products, fetchedAt: cached.fetchedAt, source: `${cached.source || 'catalog'} cache` };
      }
    } catch {
      // A missing cache is expected on the first build.
    }
  }
  throw new Error(`No product source is available: ${errors.join('; ')}`);
}

export async function saveBuildCatalog(catalog) {
  await mkdir(resolve(ROOT, '.seo-cache'), { recursive: true });
  await writeFile(CACHE_PATH, JSON.stringify({ ...catalog, spreadsheetId: CONFIG.spreadsheetId, generatedAt: new Date().toISOString() }), 'utf8');
}

export { CACHE_PATH };
