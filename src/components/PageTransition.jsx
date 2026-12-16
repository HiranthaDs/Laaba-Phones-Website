import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { StoreBrand } from './StoreHeader';

const productCountKey = 'laaba-product-opens';
let localProductOpens = 0;

function allowProductIntro() {
  try {
    localProductOpens = Math.max(localProductOpens, Number(sessionStorage.getItem(productCountKey)) || 0);
    if (localProductOpens >= 3) return false;
    sessionStorage.setItem(productCountKey, String(localProductOpens + 1));
  } catch {
    // Browsers with storage disabled can still navigate within this document.
    if (localProductOpens >= 3) return false;
  }
  localProductOpens += 1;
  return true;
}

export default function PageTransition({ children }) {
  const { pathname, search, hash, key, state } = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef(null);
  const content = useRef(null);
  const focusAfterNavigation = useRef(false);
  const [splash, setSplash] = useState(null);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = { pathname, search };
    const pathChanged = from?.pathname !== pathname;
    const preownedLink = pathname === '/phones' && search === '?condition=preowned';
    if (!pathChanged && !(from.search !== search && (preownedLink || state?.fromHeader))) return;

    if (from && pathChanged) {
      focusAfterNavigation.current = true;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }

    const product = pathname.startsWith('/product/');
    const duration = product ? 1800 : 1600;
    // A document download uses part of the same budget as its first animation.
    const remaining = from ? duration : Math.round(duration - performance.now());
    const returningHome = pathname === '/' && (from || performance.getEntriesByType('navigation')[0]?.type === 'back_forward');
    if (returningHome || remaining <= 0 || pathname.startsWith('/admin') || document.hidden ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        (product && state?.fromProductCard && (navigationType === 'POP' || !allowProductIntro()))) {
      setSplash(null);
      if (focusAfterNavigation.current && !document.getElementById('root').inert) {
        content.current?.focus({ preventScroll: true });
        focusAfterNavigation.current = false;
      }
    } else {
      // Layout effects finish before paint, including on a direct or history visit.
      setSplash({ key, duration: remaining });
    }
  }, [pathname, search, key, state, navigationType]);

  useLayoutEffect(() => {
    if (!splash) {
      if (focusAfterNavigation.current) {
        content.current?.focus({ preventScroll: true });
        focusAfterNavigation.current = false;
      }
      return;
    }

    const root = document.getElementById('root');
    root.inert = true;
    const finish = () => setSplash(current => current === splash ? null : current);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onVisibility = () => { if (document.hidden) finish(); };
    motion.addEventListener('change', finish);
    document.addEventListener('visibilitychange', onVisibility);
    // A cancelled or unavailable CSS animation must still release the page.
    const deadline = window.setTimeout(finish, splash.duration);
    return () => {
      root.inert = false;
      window.clearTimeout(deadline);
      motion.removeEventListener('change', finish);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [splash]);

  useEffect(() => {
    if (hash) {
      let anchor = hash.slice(1);
      try { anchor = decodeURIComponent(anchor); } catch { /* Keep malformed URL anchors harmless. */ }
      const frame = requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'instant' }));
      return () => cancelAnimationFrame(frame);
    }
  }, [pathname, hash]);

  return <>
    {splash && createPortal(
      <div
        key={splash.key}
        className="laaba-route-splash"
        style={{ '--splash-duration': `${splash.duration}ms` }}
        aria-hidden="true"
        onAnimationEnd={event => {
          if (event.target === event.currentTarget && event.animationName === 'laaba-curtain') {
            setSplash(current => current === splash ? null : current);
          }
        }}
      >
        <div className="route-signature"><StoreBrand /><i /></div>
        <span className="route-motto">More than just phones</span>
      </div>,
      document.body,
    )}
    <div id="main-content" className="page-transition" key={pathname} ref={content} tabIndex={-1}>{children}</div>
  </>;
}
