import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArrowRight, ArrowUpRight, Bell, CheckCircle2, CircleAlert, Download, FilePenLine, LayoutGrid, LockKeyhole, LogOut, Menu, RefreshCw, ShieldCheck, SlidersHorizontal, Smartphone, Tags, WifiOff, X } from 'lucide-react';
import ProductManager from '../components/ProductManager';
import AdminToast from '../components/AdminToast';
import AdminReminders from '../components/AdminReminders';
import { useCatalog } from '../context/CatalogContext';
import { useDocumentMeta } from '../hooks/useDocumentMeta';
import { authenticateAdmin, fetchAdminProducts, revokeAdminSession } from '../lib/adminApi';
import { clearAdminSession, readAdminSession, storeAdminSession } from '../lib/adminSession';
import { disablePush, saveReminderMode } from '../lib/adminReminders';
import { CONFIG } from '../config';

const BUILD_ID = __ADMIN_BUILD_ID__;
const statuses = ['All', 'Active', 'Offers', 'Low stock', 'Out of stock', 'Unknown stock', 'Missing price', 'Updated today', 'Draft', 'Archived', 'Inactive', 'Hidden'];

function AdminLogin({ onAuthenticated }) {
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remember, setRemember] = useState(true);
  async function submit(event) {
    event.preventDefault();
    setLoading(true); setError('');
    try {
      const result = await authenticateAdmin(password, remember);
      const stored = storeAdminSession(result, remember);
      onAuthenticated(result.sessionToken || password, remember && !stored ? 'You are signed in for now. ' + (result.sessionToken ? 'This browser could not remember this device.' : 'Update the Apps Script to enable trusted-device login.') : '');
    } catch (loginError) { setError(loginError.message); }
    finally { setLoading(false); }
  }
  return <main className="admin-login-page"><div className="login-brand-panel"><a href="/" className="login-brand"><img src="/laaba-logo.png" alt="Laaba Phones" /><span>LAABA PHONES<small>THE SHOP WORKSPACE</small></span></a><div><span className="login-eyebrow">A little less admin. More time for customers.</span><h2>Your shop.<br />At your fingertips.</h2><p>Fresh prices. Great offers. Stock that’s up to date.<br />A simple workspace for your busiest days.</p><div className="login-feature"><CheckCircle2 size={20} /> Update a price in seconds</div><div className="login-feature"><Tags size={20} /> Put your best offers online</div><div className="login-feature"><Smartphone size={20} /> Ready for your phone’s home screen</div></div><small>LAABA PHONES · Gampaha</small></div><section className="admin-login-card">
    <img className="login-card-logo" src="/laaba-logo.png" alt="Laaba Phones" width="64" height="64" />
    <div className="admin-login-card__copy"><span className="admin-kicker">Laaba workspace</span><h1>Welcome back.</h1><p>Manage products, prices and stock in one place.</p></div>
    {!CONFIG.adminApiUrl && <p className="admin-login-error" role="status">The inventory connection needs the Apps Script deployment URL.</p>}
    <form onSubmit={submit}><input type="text" name="username" value="Laaba admin" autoComplete="username" readOnly hidden /><label><span>Admin password</span><div><LockKeyhole size={17} /><input type={show ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder="Enter your password" autoFocus autoComplete="current-password" /><button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(value => !value)}>{show ? 'Hide' : 'Show'}</button></div></label><label className="remember-device"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} /><span>Keep me signed in on this device<small>Use this on your own phone or shop computer.</small></span></label>{error && <p className="admin-login-error" role="alert">{error}</p>}<button className="admin-login-submit" disabled={loading || !password || !CONFIG.adminApiUrl}>{loading ? 'Checking access...' : 'Open admin portal'} <ArrowRight size={17} /></button></form>
    <footer><span className={CONFIG.adminApiUrl ? 'is-live' : ''} />{CONFIG.adminApiUrl ? 'Secure Google Sheets connection' : 'Connection pending'}</footer>
  </section></main>;
}

function InstallInstructions({ isIos, isAndroid, onInstall, canPrompt, installed }) {
  if (installed) return <p className="admin-menu-note">This workspace is already open as an installed app.</p>;
  return <div className="admin-install-guide">
    {canPrompt && <button type="button" className="admin-install-button" onClick={onInstall}><Download size={17} /> Install workspace</button>}
    {isIos ? <>
      <p><strong>iPhone · English</strong></p><ol><li>Open this page in Safari.</li><li>Tap the Share button (square with an up arrow).</li><li>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li></ol>
      <p lang="si"><strong>iPhone · සිංහල</strong></p><ol lang="si"><li>මෙම පිටුව Safari හි විවෘත කරන්න.</li><li>Share බොත්තම (ඉහළ ඊතලය සහිත කොටුව) ඔබන්න.</li><li><strong>Add to Home Screen</strong> තෝරා <strong>Add</strong> ඔබන්න.</li></ol>
    </> : isAndroid ? <p>On Android, tap <strong>Install workspace</strong> above. If it does not appear, open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
      : <p>Use your browser menu and choose <strong>Install app</strong> when available.</p>}
    <p className="admin-menu-note">New website versions load automatically when you are not editing. Product prices refresh from Google Sheets while the workspace is open.</p>
  </div>;
}

export default function Admin() {
  const { applyProductMutation } = useCatalog();
  const [savedSession] = useState(readAdminSession);
  const [accessKey, setAccessKey] = useState(savedSession?.token || '');
  const [authState, setAuthState] = useState(savedSession ? 'checking' : 'signed-out');
  const [authError, setAuthError] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const [sessionNote, setSessionNote] = useState('');
  const [message, setMessage] = useState('');
  const [managedProducts, setManagedProducts] = useState(null);
  const [managementError, setManagementError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installed, setInstalled] = useState(() => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
  const [updateReady, setUpdateReady] = useState(false);
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('updated');
  const requestId = useRef(0);
  const loadingRef = useRef(false);
  const shellRef = useRef(null);
  const menuCloseRef = useRef(null);
  const notify = useCallback(value => setMessage(typeof value === 'string' ? { text: value, id: Date.now() } : { ...value, id: Date.now() }), []);
  const dismissMessage = useCallback(() => setMessage(''), []);
  useDocumentMeta('Daily inventory | Laaba Phones', 'Manage Laaba Phones products, prices and stock.', { canonical: '/admin-key.html', robots: 'noindex, nofollow' });

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (shellRef.current) shellRef.current.inert = true;
    menuCloseRef.current?.focus();
    const onKeyDown = event => {
      if (event.key === 'Escape') setMenuOpen(false);
      if (event.key !== 'Tab') return;
      const focusable = [...document.querySelectorAll('.admin-menu-panel button:not(:disabled), .admin-menu-panel select, .admin-menu-panel a')];
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = originalOverflow; if (shellRef.current) shellRef.current.inert = false; document.removeEventListener('keydown', onKeyDown); };
  }, [menuOpen]);

  useEffect(() => {
    const capture = event => { event.preventDefault(); setInstallPrompt(event); };
    const markInstalled = () => { setInstalled(true); setInstallPrompt(null); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', markInstalled);
    if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/admin-sw.js', { updateViaCache: 'none' }).catch(() => {});
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', markInstalled); };
  }, []);
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let active = true;
    async function checkVersion() {
      if (document.visibilityState !== 'visible') return;
      try {
        const response = await fetch('/admin-version.json', { cache: 'no-store' });
        const version = await response.json();
        if (active && response.ok && version.buildId && version.buildId !== BUILD_ID) setUpdateReady(true);
        const registration = await navigator.serviceWorker?.getRegistration();
        registration?.update().catch(() => {});
      } catch { /* The next online check will retry. */ }
    }
    checkVersion();
    const timer = setInterval(checkVersion, 60000);
    document.addEventListener('visibilitychange', checkVersion);
    window.addEventListener('online', checkVersion);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', checkVersion); window.removeEventListener('online', checkVersion); };
  }, []);
  useEffect(() => { if (updateReady && !busy) window.location.reload(); }, [updateReady, busy]);

  useEffect(() => {
    if (authState !== 'checking') return;
    let active = true;
    authenticateAdmin(accessKey, savedSession?.remember).then(result => { if (active) { storeAdminSession(result, savedSession?.remember); setAuthError(''); setAuthState('signed-in'); } }).catch(error => {
      if (!active) return;
      if (error.code === 'AUTH_REQUIRED') { clearAdminSession(); setAccessKey(''); setAuthState('signed-out'); }
      else { setAuthError('We could not reconnect. Your device is still remembered. Check your connection and try again.'); setAuthState('retry'); }
    });
    return () => { active = false; };
  }, [accessKey, authState, savedSession]);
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

  async function installApp() {
    if (!installPrompt) return;
    try { await installPrompt.prompt(); } finally { setInstallPrompt(null); }
  }
  async function logout() {
    setBusy(true);
    try {
      await disablePush(accessKey);
      if (accessKey.startsWith('laaba_session_')) await revokeAdminSession(accessKey);
    } catch (error) { if (error.code !== 'AUTH_REQUIRED') { setManagementError('Sign out could not finish. Reconnect and try again. ' + error.message); setBusy(false); return; } }
    clearAdminSession();
    try { saveReminderMode('off'); } catch {}
    requestId.current++; loadingRef.current = false;
    setAccessKey(''); setAuthState('signed-out'); setManagedProducts(null); setMessage(''); setLastSync(null); setManagementError(''); setMenuOpen(false); setBusy(false); setSessionNote('');
  }
  function productChanged(product) {
    applyProductMutation(product);
    setManagedProducts(current => [product, ...(current || []).filter(item => item.Product_ID !== product.Product_ID)]);
    try { const channel = new BroadcastChannel('laaba-catalog-updates'); channel.postMessage('refresh'); channel.close(); } catch { /* Other devices still read the live catalog. */ }
  }
  if (authState === 'checking' || authState === 'retry') return <main className="admin-login-page admin-reconnect"><div className="admin-auth-check"><img src="/laaba-logo.png" alt="Laaba Phones" width="64" height="64" />{authState === 'checking' ? <><RefreshCw className="admin-spinning" /><strong>Opening your workspace…</strong><p>No password needed on this device.</p></> : <><p role="alert">{authError}</p><button className="admin-button" onClick={() => setAuthState('checking')}>Try again</button><button className="admin-button admin-button--secondary" onClick={() => { clearAdminSession(); setAccessKey(''); setAuthState('signed-out'); }}>Use a different login</button></>}</div></main>;
  if (authState !== 'signed-in') return <AdminLogin onAuthenticated={(credential, note) => { setAccessKey(credential); setSessionNote(note); setAuthState('signed-in'); }} />;

  const categories = ['All', ...new Set((managedProducts || []).map(item => item.Category || item.category).filter(Boolean))];
  const userAgent = navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(userAgent);
  return <main className="admin-page daily-admin"><div className="shell admin-simple-shell" ref={shellRef}>
    <aside className="admin-sidebar"><a href="/admin-key.html" className="sidebar-logo"><img src="/laaba-logo.png" alt="Laaba Phones" /><span>Laaba<small>SHOP WORKSPACE</small></span></a><span className="sidebar-label">YOUR DAILY WORK</span><nav aria-label="Workspace navigation">{[['All', 'Inventory', LayoutGrid], ['Offers', 'Offers', Tags], ['Low stock', 'Low stock', CircleAlert], ['Draft', 'Drafts', FilePenLine], ['Archived', 'Archived', Archive]].map(([value, label, Icon]) => <button key={value} aria-current={status === value ? 'page' : undefined} onClick={() => { setStatus(value); setCategory('All'); }}><Icon size={19} />{label}</button>)}</nav><div className="sidebar-bottom"><div className="sidebar-tip"><Smartphone size={23} /><strong>Your shop, in your pocket.</strong><p>Install the workspace for faster access every day.</p><button onClick={() => setMenuOpen(true)}>App & reminders <ArrowRight size={15} /></button></div><Link to="/"><ArrowUpRight size={17} /> View storefront</Link><button onClick={() => setMenuOpen(true)}><SlidersHorizontal size={17} /> Workspace settings</button></div></aside>
    <header className="workspace-bar"><div className="workspace-brand"><img className="workspace-mark" src="/laaba-logo.png" alt="Laaba Phones" width="44" height="44" /><div><h1>Inventory</h1><span className={managementError || !online ? 'sync-state is-error' : 'sync-state'}>{!online ? 'Offline · reconnect to save' : managementError ? 'Sync failed' : lastSync ? 'Updated ' + lastSync.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Connecting...'}</span></div></div><div className="workspace-tools"><span className="workspace-date">{new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Colombo', weekday: 'short', day: 'numeric', month: 'short' })}</span><button onClick={() => setMenuOpen(true)} aria-label="App and daily reminders" title="App and daily reminders"><Bell size={19} /></button><button onClick={refresh} disabled={busy || refreshing || !online} aria-label="Refresh inventory" title="Refresh inventory"><RefreshCw size={19} className={refreshing ? 'admin-spinning' : ''} /></button><button onClick={() => setMenuOpen(true)} aria-label="Open workspace menu"><Menu size={21} /></button></div></header>
    {!online && <div className="admin-offline" role="status"><WifiOff size={18} /> You’re offline. Reconnect before saving changes. Any open form stays here.</div>}
    {sessionNote && <p className="admin-session-note" role="status">{sessionNote}</p>}
    {managementError && <div className="admin-error" role="alert">{managementError} {managedProducts !== null && 'Showing the last successful inventory. Refresh before editing.'}</div>}
    {managedProducts === null ? <div className="smart-product-empty"><RefreshCw size={28} /><h2>{managementError ? 'Inventory could not be loaded' : 'Loading your inventory'}</h2><p>{managementError ? 'Use Refresh inventory to reconnect.' : 'Reading products, including drafts and archived items.'}</p></div> : <ProductManager products={managedProducts} accessKey={accessKey} onChanged={productChanged} onMessage={notify} onBusyChange={setBusy} refreshing={refreshing} online={online} filters={{ category, status, sort }} onFiltersChange={({ category: nextCategory, status: nextStatus, sort: nextSort }) => { if (nextCategory !== undefined) setCategory(nextCategory); if (nextStatus !== undefined) setStatus(nextStatus); if (nextSort !== undefined) setSort(nextSort); }} />}
  </div>
  {menuOpen && <div className="admin-menu-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMenuOpen(false); }}><aside className="admin-menu-panel" role="dialog" aria-modal="true" aria-label="Workspace menu"><header><div><img className="workspace-mark" src="/laaba-logo.png" alt="Laaba Phones" width="44" height="44" /><strong>Workspace menu</strong></div><button ref={menuCloseRef} onClick={() => setMenuOpen(false)} aria-label="Close workspace menu"><X size={21} /></button></header><div className="admin-menu-scroll">
    <section><h2><SlidersHorizontal size={18} /> Inventory view</h2><label>Category<select value={category} onChange={event => setCategory(event.target.value)} aria-label="Menu category filter">{categories.map(item => <option key={item} value={item}>{item === 'All' ? 'All categories' : item}</option>)}</select></label><label>Status<select value={status} onChange={event => setStatus(event.target.value)} aria-label="Menu status filter">{statuses.map(item => <option key={item} value={item}>{item === 'All' ? 'All statuses' : item}</option>)}</select></label><label>Sort by<select value={sort} onChange={event => setSort(event.target.value)} aria-label="Menu sort products"><option value="updated">Recently updated</option><option value="name">Name A–Z</option><option value="stock">Lowest stock</option><option value="price">Lowest price</option></select></label><button className="admin-menu-clear" onClick={() => { setCategory('All'); setStatus('All'); setSort('updated'); }}>Reset filters</button></section>
    <section><h2><Smartphone size={18} /> Install on your phone</h2><InstallInstructions isIos={isIos} isAndroid={isAndroid} onInstall={installApp} canPrompt={Boolean(installPrompt)} installed={installed} /></section>
    <div id="admin-reminders-slot" />
    <section><h2><ShieldCheck size={18} /> This device</h2><p className="admin-menu-note">{accessKey.startsWith('laaba_session_') ? 'Trusted access is active. Sign out when you want to remove access from this device.' : 'Signed in for this visit. Deploy the updated backend to remember this device.'}</p><button className="admin-menu-row" onClick={() => { refresh(); setMenuOpen(false); }} disabled={busy || refreshing}><RefreshCw size={18} /> Refresh inventory</button><Link className="admin-menu-row" to="/"><ArrowUpRight size={18} /> Open storefront</Link><button className="admin-menu-row" onClick={logout} disabled={busy}><LogOut size={18} /> Sign out</button></section>
  </div></aside></div>}
  <AdminReminders accessKey={accessKey} installed={installed} onMessage={notify} visible={menuOpen} />
  <AdminToast message={message} onClose={dismissMessage} />
  </main>;
}
