import { useEffect, useRef } from 'react';
import { CheckCircle2, X } from 'lucide-react';

export default function AdminToast({ message, onClose }) {
  const element = useRef(null);
  useEffect(() => {
    if (!message) return;
    const toast = element.current;
    // The popover layer keeps confirmations visible above an open product dialog.
    try { toast?.showPopover(); } catch { /* Fixed positioning is the fallback. */ }
    const timeout = setTimeout(onClose, 10000);
    return () => { clearTimeout(timeout); try { toast?.hidePopover(); } catch {} };
  }, [message, onClose]);
  if (!message) return null;
  return <div ref={element} popover="manual" className="admin-toast" role="status" aria-live="polite" aria-atomic="true">
    <CheckCircle2 size={25} /><div><strong>{message.title || 'All done'}</strong><p>{message.text || message}</p></div>
    <button type="button" onClick={onClose} aria-label="Dismiss notification"><X size={18} /></button>
  </div>;
}
