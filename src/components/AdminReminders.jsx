import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellRing, Check, LoaderCircle } from 'lucide-react';
import { disablePush, pushRequest, readReminderMode, reminderSlot, saveReminderMode } from '../lib/adminReminders';

export default function AdminReminders({ accessKey, installed, onMessage, visible }) {
  const [mode, setMode] = useState(readReminderMode);
  const [config, setConfig] = useState(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  useEffect(() => { setTarget(visible ? document.getElementById('admin-reminders-slot') : null); }, [visible]);
  const supported = 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator;
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  useEffect(() => {
    let active = true;
    pushRequest('config').then(value => { if (active) setConfig(value); }).catch(() => { if (active) setConfig({ configured: false }); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (mode !== 'push') return;
    let active = true;
    async function renew() {
      try {
        const registration = await navigator.serviceWorker?.getRegistration();
        const subscription = await registration?.pushManager?.getSubscription();
        if (!subscription || Notification.permission !== 'granted') {
          if (active) { setMode('off'); saveReminderMode('off'); }
          return;
        }
        await pushRequest('subscribe', accessKey, { subscription: subscription.toJSON() });
      } catch { if (active) setError('Could not confirm background reminders. Reconnect and enable them again.'); }
    }
    renew();
    return () => { active = false; };
  }, [accessKey, mode]);
  useEffect(() => {
    if (mode !== 'open') return;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const slot = reminderSlot();
      try {
        if (!slot || localStorage.getItem('laaba-last-reminder') === slot) return;
        localStorage.setItem('laaba-last-reminder', slot);
        onMessage({ title: slot.endsWith('08:30') ? '8:30 AM · Morning check' : '8:50 AM · Final check', text: 'Check today’s prices, offers and stock. Your inventory is ready to review.' });
      } catch { /* Avoid repeated reminders if storage is unavailable. */ }
    };
    check();
    const timer = setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, [mode, onMessage]);
  async function enablePush() {
    setWorking(true); setError('');
    let subscription;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Notifications are blocked. Allow them in your browser or phone settings, then try again.' : 'Notification permission was not granted. You can try again anytime.');
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active) throw new Error('The app is still getting ready. Reload once, then enable reminders.');
      const base64 = config.publicKey.replace(/-/g, '+').replace(/_/g, '/');
      const key = Uint8Array.from(atob(base64 + '='.repeat((4 - base64.length % 4) % 4)), char => char.charCodeAt(0));
      subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      await pushRequest('subscribe', accessKey, { subscription: subscription.toJSON() });
      saveReminderMode('push'); setMode('push');
      onMessage({ title: 'Daily reminders enabled', text: '8:30 AM and 8:50 AM, Sri Lanka time. You can close the app.' });
    } catch (err) { setError(err.message); if (subscription && mode !== 'push') await subscription.unsubscribe().catch(() => {}); }
    finally { setWorking(false); }
  }
  async function changeMode(next) {
    setWorking(true); setError('');
    try {
      if (mode === 'push') await disablePush(accessKey);
      saveReminderMode(next); setMode(next);
      onMessage({ title: next === 'off' ? 'Reminders turned off' : 'In-app reminders enabled', text: next === 'off' ? 'This device will no longer receive daily reminders.' : 'Keep the portal open to see your 8:30 AM and 8:50 AM reminders.' });
    } catch (err) { setError(err.message); }
    finally { setWorking(false); }
  }
  if (!visible || !target) return null;
  return createPortal(<section className="admin-reminders"><h2><BellRing size={18} /> Daily reminders</h2>
    <div className="reminder-schedule"><span><strong>8:30</strong> AM</span><span><strong>8:50</strong> AM</span></div>
    <p>Every day · Sri Lanka time<br />A quick check of prices, offers and stock.</p>
    <div className="reminder-state"><Check size={15} />{mode === 'push' ? 'Background reminders enabled on this device' : mode === 'open' ? 'Reminders enabled while the portal is open' : 'Reminders are off on this device'}</div>
    {error && <p className="admin-login-error" role="alert">{error}</p>}
    {isIos && !installed ? <p>Add this app to your iPhone Home Screen, then open it there to enable notifications.</p> : !supported ? <p>This browser supports in-app reminders only.</p> : config?.configured ? <button className="admin-install-button" disabled={working} onClick={enablePush}><Bell size={17} />{mode === 'push' ? 'Reconnect notifications' : 'Enable daily notifications'}</button> : <p className="admin-menu-note">{config ? 'Background notifications need server setup. You can use reminders while the portal is open now.' : 'Checking background notifications…'}</p>}
    {mode !== 'open' && mode !== 'push' && <button className="admin-menu-row" disabled={working} onClick={() => changeMode('open')}><Bell size={17} /> Remind me while the portal is open</button>}
    {mode !== 'off' && <button className="admin-menu-row" disabled={working} onClick={() => changeMode('off')}>Turn off reminders</button>}
    {working && <p role="status"><LoaderCircle size={16} className="admin-spinning" /> Updating reminders…</p>}
  </section>, target);
}
