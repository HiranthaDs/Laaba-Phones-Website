import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, MessageCircle, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { CONFIG } from '../config';
import WhatsAppIcon from './WhatsAppIcon';

export default function FloatingWhatsApp() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const panel = useRef(null);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const dismiss = (event) => {
      if (event.key === 'Escape' || (event.type === 'pointerdown' && !panel.current?.contains(event.target))) setOpen(false);
    };
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
    };
  }, [open]);
  if (pathname.startsWith('/admin')) return null;

  const topic = pathname.startsWith('/product/') ? 'this product' : pathname === '/cart' ? 'my bag' : 'a phone';
  const chatUrl = (message) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;
  return (
    <div className="laaba-chat" ref={panel}>
      {open && <div className="laaba-chat-panel" id="laaba-chat-panel">
        <div className="laaba-chat-head">
          <span className="laaba-chat-icon"><WhatsAppIcon size={24} /></span>
          <div><strong>Chat with Laaba</strong><small>Ask us before you choose</small></div>
          <button type="button" aria-label="Close WhatsApp options" onClick={() => setOpen(false)}><X size={19} /></button>
        </div>
        <p>Need a hand with {topic}? Start with one of these messages.</p>
        <a href={chatUrl(`Hi Laaba Phones! Can you help me with ${topic}?`)} target="_blank" rel="noreferrer">Ask about {topic}<ArrowUpRight size={17} /></a>
        <a href={chatUrl('Hi Laaba Phones! Can you help me compare available phones for my budget?')} target="_blank" rel="noreferrer">Find a phone for my budget<ArrowUpRight size={17} /></a>
        <a href={chatUrl('Hi Laaba Phones! I would like to confirm stock, condition and warranty before visiting.')} target="_blank" rel="noreferrer">Check stock and warranty<ArrowUpRight size={17} /></a>
      </div>}
      <button className="laaba-chat-trigger" type="button" aria-label={open ? 'Close WhatsApp options' : 'Open WhatsApp options'} aria-expanded={open} aria-controls="laaba-chat-panel" onClick={() => setOpen((value) => !value)}>
        <span><WhatsAppIcon size={25} /></span><b>{open ? 'Close chat' : 'Need help?'}</b>{open ? <X size={16} /> : <MessageCircle size={16} />}
      </button>
    </div>
  );
}
