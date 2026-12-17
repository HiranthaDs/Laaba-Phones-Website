import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CONFIG } from '../config';
import { fetchCatalog, normalizeProductRecord, readCatalogCache } from '../lib/catalog';

const CatalogContext = createContext(null);

function readBootstrap() {
  try {
    const data = JSON.parse(document.getElementById('catalog-bootstrap')?.textContent || 'null');
    return data?.spreadsheetId === CONFIG.spreadsheetId && Array.isArray(data?.products) ? data : null;
  } catch { return null; }
}

export function CatalogProvider({ children }) {
  const [bootstrap] = useState(readBootstrap);
  const [products, setProducts] = useState(() => bootstrap?.products || []);
  const [loading, setLoading] = useState(!bootstrap);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [source, setSource] = useState(bootstrap ? 'build-snapshot' : 'live');
  const controllerRef = useRef(null);
  const mountedRef = useRef(false);

  const load = useCallback(async ({ background = false } = {}) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    let timedOut = false;
    const isCurrentRequest = () => mountedRef.current && controllerRef.current === controller;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45_000);
    setError('');
    setLoading(!background);
    setRefreshing(background);
    try {
      const nextProducts = await fetchCatalog(controller.signal);
      if (!isCurrentRequest() || controller.signal.aborted) return;
      setProducts(nextProducts);
      setSource('live');
      setError('');
      return true;
    } catch (loadError) {
      if (!isCurrentRequest()) return false;
      if (timedOut) {
        setError('The catalog took too long to respond. Please try again.');
      } else if (!controller.signal.aborted) {
        setError(loadError?.message || 'The live catalog could not be loaded.');
      }
      return false;
    } finally {
      clearTimeout(timeout);
      if (isCurrentRequest()) {
        controllerRef.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    const snapshotController = new AbortController();
    let liveSucceeded = false;
    let liveFinished = false;
    const liveRequest = load({ background: Boolean(bootstrap) }).then((succeeded) => {
      liveSucceeded = succeeded;
      return succeeded;
    }).finally(() => {
      liveFinished = true;
    });
    (async () => {
      let newestSnapshotAt = Date.parse(bootstrap?.fetchedAt) || 0;
      const cached = await readCatalogCache();
      if (!active || liveSucceeded) return;
      if (cached?.products?.length && (!bootstrap || Number(cached.savedAt) > Date.parse(bootstrap.fetchedAt))) {
        const isFresh = Date.now() - Number(cached.savedAt || 0) <= CONFIG.cacheMaxAge;
        setProducts(cached.products);
        setSource(isFresh ? 'cache' : 'stale-cache');
        setLoading(false);
        setRefreshing(!liveFinished);
        newestSnapshotAt = Number(cached.savedAt) || 0;
      }
      // Direct product pages only embed their own item. Load the complete local
      // snapshot so navigation and search still work if both Google sources fail.
      if (import.meta.env.PROD) {
        try {
          const response = await fetch('/catalog-snapshot.json', { signal: snapshotController.signal });
          if (!response.ok) throw new Error('Catalogue snapshot unavailable');
          const snapshot = await response.json();
          if (active && !liveSucceeded && snapshot.spreadsheetId === CONFIG.spreadsheetId && Array.isArray(snapshot.products) && Date.parse(snapshot.fetchedAt) >= newestSnapshotAt) {
            setProducts(snapshot.products);
            setSource('build-snapshot');
            setLoading(false);
            setRefreshing(!liveFinished);
          }
        } catch { /* Live API and browser cache remain the other catalogue sources. */ }
      }
      await liveRequest;
    })();
    return () => {
      active = false;
      snapshotController.abort();
      mountedRef.current = false;
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [load, bootstrap]);

  useEffect(() => {
    const refreshVisible = () => {
      if (document.visibilityState === 'visible' && !controllerRef.current && !window.location.pathname.startsWith('/admin')) load({ background: true });
    };
    let channel;
    try {
      channel = new BroadcastChannel('laaba-catalog-updates');
      channel.onmessage = refreshVisible;
    } catch { /* BroadcastChannel is optional. */ }
    const timer = setInterval(refreshVisible, 60000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refreshVisible); channel?.close(); };
  }, [load]);

  const productMap = useMemo(() => new Map(products.map((product) => [product.Product_ID, product])), [products]);
  const categories = useMemo(() => ['All', ...new Set(products.map((product) => product.category).filter(Boolean))], [products]);
  const brands = useMemo(() => [...new Set(products.map((product) => product.Brand).filter(Boolean))].sort(), [products]);

  const applyProductMutation = useCallback((rawProduct) => {
    const normalized = normalizeProductRecord(rawProduct);
    setProducts((current) => {
      const withoutProduct = current.filter((item) => item.Product_ID !== normalized.Product_ID);
      if (/inactive|hidden|deleted|draft|disabled|archived/.test(String(normalized.Status).toLowerCase())) return withoutProduct;
      return [normalized, ...withoutProduct];
    });
    setSource('live');
  }, []);

  const value = useMemo(() => ({
    products,
    productMap,
    categories,
    brands,
    loading,
    refreshing,
    error,
    source,
    retry: () => load({ background: products.length > 0 }),
    applyProductMutation,
  }), [products, productMap, categories, brands, loading, refreshing, error, source, load, applyProductMutation]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const context = useContext(CatalogContext);
  if (!context) throw new Error('useCatalog must be used inside CatalogProvider');
  return context;
}
