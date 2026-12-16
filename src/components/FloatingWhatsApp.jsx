import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, MessageCircle, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { CONFIG } from '../config';
import WhatsAppIcon from './WhatsAppIcon';
import ExchangeField from './ExchangeField';
import { useCatalog } from '../context/CatalogContext';

const chatUrl = (message) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(message)}`;
const exchangeFields = [
  ['Model', 'e.g. iPhone 13'],
  ['Storage', 'e.g. 128 GB'],
  ['RAM', 'e.g. 4 GB'],
  ['Color', 'e.g. Midnight'],
];

function ExchangeOption() {
  const { products } = useCatalog();
  const [directory, setDirectory] = useState(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (expanded && !directory) {
      import('../data/exchange-devices.json').then(module => setDirectory(module.default)).catch(() => {});
    }
  }, [expanded, directory]);

  const options = useMemo(() => {
    const phones = products.filter(product => product.category === 'Mobile');
    const brands = new Set(['Samsung', 'Sony', 'Apple', 'Google', 'Xiaomi', ...phones.map(p => p.Brand).filter(Boolean)]);
    const models = new Set(phones.map(p => p.Product_Name.toLowerCase().startsWith(p.Brand.toLowerCase()) ? p.Product_Name : `${p.Brand} ${p.Product_Name}`.trim()));
    for (const [brand, names] of Object.entries(directory?.models || {})) {
      brands.add(brand);
      for (const name of names) models.add(`${brand} ${name}`);
    }
    const variants = phones.flatMap(p => p.variants || []);
    const capacities = (values, key) => [...new Set([...values, ...variants.map(v => v[key]).filter(Boolean)])];
    return {
      brands: [...brands], Model: [...models],
      Storage: capacities(['32 GB', '64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB', '16 GB', '8 GB', '4 GB', '2 GB', '1 GB', '512 MB', '256 MB', '128 MB'], 'rom'),
      RAM: capacities(['4 GB', '6 GB', '8 GB', '12 GB', '16 GB', '24 GB', '32 GB', '18 GB', '10 GB', '3 GB', '2 GB', '1.5 GB', '1 GB', '768 MB', '512 MB', '256 MB', '128 MB'], 'ram'),
      Color: [...new Set(['Black', 'White', 'Blue', 'Silver', 'Gold', ...variants.map(v => v.color).filter(Boolean), ...(directory?.colors || [])])],
    };
  }, [products, directory]);

  function sendExchange(event) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const message = [
      "Hi Laaba Phones! I'd like to exchange my phone.",
      ...exchangeFields.map(([label]) => `${label}: ${values.get(label).trim()}`),
      `Full set with box: ${values.has('fullSet') ? 'Yes' : 'No'}`,
    ].join('\n');
    window.open(chatUrl(message), '_blank', 'noopener,noreferrer');
  }

  return (
    <details className="laaba-exchange" onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Exchange my phone <ChevronDown size={17} /></summary>
      <form onSubmit={sendExchange}>
        {exchangeFields.map(([label, example]) => (
          <ExchangeField key={label} label={label} example={example} options={options[label]} brands={label === 'Model' ? options.brands : undefined} />
        ))}
        <label className="laaba-exchange-box"><input type="checkbox" name="fullSet" />Full set with box</label>
        <button type="submit">Send to WhatsApp <ArrowUpRight size={17} /></button>
      </form>
    </details>
  );
}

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
  return (
    <div className="laaba-chat" ref={panel}>
      {open && <div className="laaba-chat-panel" id="laaba-chat-panel">
        <div className="laaba-chat-head">
          <span className="laaba-chat-icon"><WhatsAppIcon size={24} /></span>
          <div><strong>Laaba Phones</strong><small>Ask us before you choose</small></div>
          <button type="button" aria-label="Close WhatsApp options" onClick={() => setOpen(false)}><X size={19} /></button>
        </div>
        <p>Need a hand with {topic}? Start with one of these messages.</p>
        <a href={chatUrl(`Hi Laaba Phones! Can you help me with ${topic}?`)} target="_blank" rel="noreferrer">Ask about {topic}<ArrowUpRight size={17} /></a>
        <a href={chatUrl('Hi Laaba Phones! Can you help me compare available phones for my budget?')} target="_blank" rel="noreferrer">Find a phone for my budget<ArrowUpRight size={17} /></a>
        <a href={chatUrl('Hi Laaba Phones! I would like to confirm stock, condition and warranty before visiting.')} target="_blank" rel="noreferrer">Check stock and warranty<ArrowUpRight size={17} /></a>
        <ExchangeOption />
      </div>}
      <button className="laaba-chat-trigger" type="button" aria-label={open ? 'Close WhatsApp options' : 'Open WhatsApp options'} aria-expanded={open} aria-controls="laaba-chat-panel" onClick={() => setOpen((value) => !value)}>
        <span><WhatsAppIcon size={25} /></span><b>{open ? 'Close chat' : 'Need help?'}</b>{open ? <X size={16} /> : <MessageCircle size={16} />}
      </button>
    </div>
  );
}
