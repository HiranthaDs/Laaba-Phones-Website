import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, CheckCircle2, ChevronRight, LockKeyhole, LogOut,
  Monitor, RefreshCw, Settings2, X,
} from 'lucide-react';
import ProductManager from '../components/ProductManager';
import { useCatalog } from '../context/CatalogContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { authenticateAdmin, fetchAdminProducts } from '../lib/adminApi';
import { CONFIG } from '../config';
import '../styles/admin.css';
import '../styles/admin-workspace.css';

function AdminLogin({ onAuthenticated }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setLoading(true); setError('');
    try {
      await authenticateAdmin(password);
      sessionStorage.setItem('laaba-admin-access-key', password);
      sessionStorage.setItem('laaba-admin-authenticated', 'true');
      onAuthenticated(password);
    } catch (loginError) { setError(loginError.message); }
    finally { setLoading(false); }
  }

  return <main className="admin-login-page"><section className="admin-login-card">
    
    <div className="admin-login-card__copy"><span className="admin-kicker">Authorised team access</span><h1>Welcome back.</h1><p>Sign in to add products and keep the storefront catalog up to date.</p></div>
    {!CONFIG.adminApiUrl && <p className="admin-login-error" role="status">The new inventory is ready to connect. Deploy the supplied Code.gs file, then send the new deployment URL to finish setup.</p>}<form onSubmit={submit}><label><span>Admin password</span><div><LockKeyhole size={17} /><input type={show ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" autoFocus autoComplete="current-password" /><button type="button" onClick={() => setShow((value) => !value)}>{show ? 'Hide' : 'Show'}</button></div></label>{error && <p className="admin-login-error" role="alert">{error}</p>}<button className="admin-login-submit" disabled={loading || !password || !CONFIG.adminApiUrl}>{loading ? 'Checking access...' : 'Open admin portal'} <ArrowRight size={17} /></button></form>
    <footer><span className={CONFIG.adminApiUrl ? 'is-live' : ''} />{CONFIG.adminApiUrl ? 'Protected by Google Apps Script' : 'Awaiting the new Apps Script deployment'}</footer>
  </section></main>;
}

export default function Admin() {
  const { applyProductMutation } = useCatalog();
  const [accessKey, setAccessKey] = useState(() => sessionStorage.getItem('laaba-admin-access-key') || '');
  const [authState, setAuthState] = useState(() => sessionStorage.getItem('laaba-admin-authenticated') === 'true' ? 'checking' : 'signed-out');
  const [message, setMessage] = useState('');
  const [managedProducts, setManagedProducts] = useState(null);
  const [managementError, setManagementError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const loadingRef = useRef(false);
  useDocumentMeta('Daily inventory | Laaba Phones', 'Manage Laaba Phones products, prices and stock.', { canonical: '/admin-key.html', robots: 'noindex, nofollow' });

  useEffect(() => {
    if (authState !== 'checking') return;
    let active = true;
    authenticateAdmin(accessKey).then(() => { if (active) setAuthState('signed-in'); }).catch(() => {
      if (!active) return;
      sessionStorage.removeItem('laaba-admin-access-key');
      sessionStorage.removeItem('laaba-admin-authenticated');
      setAccessKey(''); setAuthState('signed-out');
    });
    return () => { active = false; };
  }, [accessKey, authState]);

  const refresh = useCallback(async () => {
    if (loadingRef.current) return;
    const id = ++requestId.current;
    loadingRef.current = true;
    setRefreshing(true);
    try {
      const items = await fetchAdminProducts(accessKey);
      if (id !== requestId.current) return;
      setManagedProducts(items); setManagementError(''); setLastSync(new Date());
    } catch (error) { if (id === requestId.current) setManagementError(error.message); }
    finally { if (id === requestId.current) { loadingRef.current = false; setRefreshing(false); } }
  }, [accessKey]);

  useEffect(() => {
    if (authState !== 'signed-in') return;
    refresh();
    return () => { requestId.current++; loadingRef.current = false; };
  }, [authState, refresh]);

  useEffect(() => {
    if (authState !== 'signed-in' || busy) return;
    const refreshIfVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    const timer = setInterval(refreshIfVisible, 60000);
    document.addEventListener('visibilitychange', refreshIfVisible);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refreshIfVisible); };
  }, [authState, busy, refresh]);

  function logout() {
    sessionStorage.removeItem('laaba-admin-access-key');
    sessionStorage.removeItem('laaba-admin-authenticated');
    requestId.current++; loadingRef.current = false;
    setAccessKey(''); setAuthState('signed-out'); setManagedProducts(null); setMessage(''); setLastSync(null); setManagementError('');
  }
  function productChanged(product) {
    applyProductMutation(product);
    setManagedProducts(current => [product, ...(current || []).filter(item => item.Product_ID !== product.Product_ID)]);
  }

  if (authState === 'checking') return <main className="admin-login-page"><div className="admin-auth-check"><RefreshCw className="admin-spinning" /><strong>Checking access...</strong></div></main>;
  if (authState !== 'signed-in') return <AdminLogin onAuthenticated={password => { setAccessKey(password); setAuthState('signed-in'); }} />;

  return <main className="admin-page daily-admin"><div className="shell admin-simple-shell">
    <header className="workspace-bar"><div><h1>Inventory</h1><span className={managementError ? 'sync-state is-error' : 'sync-state'}>{managementError ? 'Sync failed' : lastSync ? 'Synced ' + lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Connecting...'}</span></div><div className="workspace-tools"><button onClick={refresh} disabled={busy || refreshing} aria-label="Refresh inventory" title="Refresh inventory"><RefreshCw size={19} className={refreshing ? 'admin-spinning' : ''} /></button><details className="workspace-menu"><summary aria-label="Workspace menu"><Settings2 size={19} /></summary><div><Link to="/">Open storefront <ArrowUpRight size={16} /></Link><button onClick={logout} disabled={busy}><LogOut size={16} /> Sign out</button></div></details></div></header>
    {managementError && <div className="admin-error" role="alert">{managementError} {managedProducts !== null && 'Showing the last successful inventory. Refresh before editing.'}</div>}
    {message && <div className="admin-success" role="status"><CheckCircle2 size={18} /><span>{message}</span><button className="admin-icon-button" onClick={() => setMessage('')} aria-label="Dismiss notification"><X size={16} /></button></div>}
    {managedProducts === null ? <div className="smart-product-empty"><RefreshCw size={28} /><h2>{managementError ? 'Inventory could not be loaded' : 'Loading your inventory'}</h2><p>{managementError ? 'Use Refresh inventory to reconnect.' : 'Reading products, including drafts and archived items.'}</p></div> : <ProductManager products={managedProducts} accessKey={accessKey} onChanged={productChanged} onMessage={setMessage} onBusyChange={setBusy} refreshing={refreshing} />}
  </div></main>;
}
