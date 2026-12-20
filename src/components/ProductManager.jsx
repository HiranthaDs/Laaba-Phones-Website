import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive, ArrowLeft, ArrowRight, Check, CircleAlert, Copy,
  Download, DollarSign, Eye, Image as ImageIcon, Layers3, LoaderCircle, Package,
  Pencil, Plus, Save, Search, Sparkles, Tags, Trash2, UploadCloud, X,
} from 'lucide-react';
import SmartImage from './SmartImage';
import { CONFIG, PLACEHOLDER_IMAGE } from '../config';
import { saveProductToSheet, setProductStatuses, uploadProductImage } from '../lib/adminApi';
import { formatPrice, getPricing, numberFrom } from '../lib/catalog';
import { suppliedBrandNames } from '../lib/brandAssets';

const DRAFT_KEY = 'laaba-product-editor-draft-v6-' + CONFIG.spreadsheetId;
const categories = ['Mobile', 'Accessories', 'Tablets', 'Laptops', 'Wearables', 'Other'];
const productTypes = [
  'Smartphone', 'Feature phone', 'Tablet', 'Laptop', 'Smartwatch', 'Fitness tracker',
  'Earbuds', 'Headphones', 'Speaker', 'Charger', 'Cable', 'Power bank', 'Adapter',
  'Phone case', 'Screen protector', 'Memory card', 'Microphone', 'Camera accessory', 'Other',
];
const warranties = [
  'No warranty', '3 months', '6 months', '1 year', '18 months', '2 years',
  'Manufacturer warranty', 'AppleCare', 'AppleCare+', '1 year Apple warranty',
];
const ramOptions = ['Not applicable', '1GB', '2GB', '3GB', '4GB', '6GB', '8GB', '12GB', '16GB', '18GB', '24GB', '32GB', '64GB'];
const storageOptions = ['Not applicable', '8GB', '16GB', '32GB', '64GB', '128GB', '256GB', '512GB', '1TB', '2TB'];
const colourOptions = [
  'Black', 'White', 'Blue', 'Navy', 'Green', 'Mint', 'Red', 'Pink', 'Purple', 'Violet',
  'Yellow', 'Orange', 'Gold', 'Silver', 'Grey', 'Graphite', 'Titanium', 'Natural Titanium',
  'Desert Titanium', 'Rose Gold', 'Cream', 'Beige', 'Brown', 'Clear',
];
const brandOptions = [...new Set([
  'Apple', 'Samsung', 'Google', 'Huawei', 'OPPO', 'vivo', 'OnePlus', 'realme', 'Nothing',
  'Motorola', 'Tecno', 'ZTE', 'Sony', 'Oraimo', 'Anker', 'Soundcore', 'UGREEN', ...suppliedBrandNames,
])].sort((a, b) => a.localeCompare(b));

const blankVariant = () => ({ ram: '', rom: '', color: '', sku: '', price: '', discountPrice: '', stockQty: '' });
const blankProduct = () => ({
  Product_ID: '', Product_Name: '', Product_Type: 'Smartphone', Category: 'Mobile', Brand: '', SKU: '', Model_Number: '',
  Condition: 'Brand New', Warranty: '', Status: 'Active', Featured: '', Description: '',
  Highlights: '', Display_Details: '', Performance_Details: '', Camera_Details: '', Battery_Details: '',
  Connectivity_Details: '', In_The_Box: '', GSM_Arena_URL: '', detailSections: [],
  images: [], variants: [blankVariant()],
});
const clean = (value) => String(value ?? '').trim();
const splitColours = (value) => [...new Set(clean(value).split(',').map((item) => item.trim()).filter(Boolean))];
const safeNumber = (value) => value === '' || value === null || value === undefined ? 0 : numberFrom(value);
const mergeOptions = (presets, values = []) => [...new Set([...presets, ...values.map(clean).filter(Boolean)])].sort((a, b) => a.localeCompare(b));
const randomLetterId = () => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else bytes.forEach((_, index) => { bytes[index] = Math.floor(Math.random() * 256); });
  return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
};
const uniqueRandomId = (existingIds = []) => {
  const existing = new Set(existingIds.map((item) => clean(item).toUpperCase()));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = randomLetterId();
    if (!existing.has(candidate)) return candidate;
  }
  return randomLetterId();
};

function productToDraft(product) {
  if (!product) return blankProduct();
  const variants = product.variants?.length
    ? product.variants.map((item, index) => ({
      ...blankVariant(), ...item,
      price: item.price || '', discountPrice: item.discountPrice || '',
      stockQty: item.stockQty ?? '',
    }))
    : [{
      ...blankVariant(), sku: product.SKU || '', price: product.Price || '',
      discountPrice: product.Discount_Price || '', stockQty: product.Stock_Qty ?? '',
    }];
  return {
    ...blankProduct(), ...product, Condition: product.Condition || '',
    images: product.images?.length ? [...product.images] : Array.from({ length: 8 }, (_, i) => product['Image_URL' + (i + 1)]).filter(Boolean),
    variants,
  };
}

function loadRecoveredDraft() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    return parsed?.Product_Name || parsed?.Product_ID ? productToDraft(parsed) : null;
  } catch { return null; }
}

function normalizeVariant(item) {
  let price = safeNumber(item.price);
  let discountPrice = safeNumber(item.discountPrice);
  if (!price && discountPrice) { price = discountPrice; discountPrice = 0; }
  const hasStock = item.stockQty !== '' && item.stockQty !== null && item.stockQty !== undefined;
  return {
    ram: clean(item.ram),
    rom: clean(item.rom),
    color: splitColours(item.color).join(', '),
    sku: clean(item.sku),
    price,
    discountPrice: price > 0 && discountPrice > 0 && discountPrice < price ? discountPrice : 0,
    stockQty: hasStock ? Math.max(0, Math.floor(safeNumber(item.stockQty))) : null,
  };
}

function productPayload(draft) {
  const variants = draft.variants
    .filter((item) => [item.ram, item.rom, item.color, item.sku, item.price, item.discountPrice, item.stockQty].some((value) => clean(value)))
    .map(normalizeVariant);
  const priced = variants.filter((item) => item.price > 0);
  const cheapest = priced.reduce((best, item) => {
    const current = item.discountPrice || item.price;
    const bestCurrent = best ? best.discountPrice || best.price : Number.POSITIVE_INFINITY;
    return current < bestCurrent ? item : best;
  }, null);
  const stockIsKnown = variants.length > 0 && variants.every((item) => item.stockQty !== null);
  return {
    _revision: draft._revision,
    Product_ID: clean(draft.Product_ID),
    Product_Name: clean(draft.Product_Name),
    Product_Type: clean(draft.Product_Type),
    Category: clean(draft.Category),
    Brand: clean(draft.Brand),
    SKU: clean(draft.SKU),
    Model_Number: clean(draft.Model_Number),
    Condition: clean(draft.Condition),
    Warranty: clean(draft.Warranty),
    Status: clean(draft.Status) || 'Active',
    Featured: clean(draft.Featured),
    Description: clean(draft.Description),
    Highlights: clean(draft.Highlights),
    Display_Details: clean(draft.Display_Details),
    Performance_Details: clean(draft.Performance_Details),
    Camera_Details: clean(draft.Camera_Details),
    Battery_Details: clean(draft.Battery_Details),
    Connectivity_Details: clean(draft.Connectivity_Details),
    In_The_Box: clean(draft.In_The_Box),
    GSM_Arena_URL: clean(draft.GSM_Arena_URL),
    detailSections: Array.isArray(draft.detailSections) ? draft.detailSections : [],
    Stock_Qty: stockIsKnown ? variants.reduce((total, item) => total + (item.stockQty || 0), 0) : null,
    Price: cheapest?.price || 0,
    Discount_Price: cheapest?.discountPrice || 0,
    images: draft.images.map(clean).filter(Boolean).slice(0, 8),
    variants,
  };
}

function validateDraft(draft) {
  const errors = {};
  if (!clean(draft.Product_Name)) errors.Product_Name = 'Product name is required.';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{1,119}$/.test(clean(draft.Product_ID))) errors.Product_ID = 'Use 2-120 letters, numbers, dots, dashes or underscores.';
  if (!clean(draft.Brand)) errors.Brand = 'Brand is required.';
  if (!clean(draft.Category)) errors.Category = 'Category is required.';
  if (!clean(draft.Product_Type)) errors.Product_Type = 'Product type is required.';
  if (draft.images.some((item) => clean(item) && !/^https:\/\//i.test(clean(item)))) errors.images = 'Every image URL must start with https://.';
  draft.variants.forEach((item, index) => {
    const price = safeNumber(item.price);
    const offer = safeNumber(item.discountPrice);
    if ([item.price, item.discountPrice].some(value => value !== '' && value !== null && value !== undefined && (!Number.isFinite(Number(value)) || Number(value) < 0))) errors[`variant-${index}`] = 'Enter a valid price of 0 or more.';
    if (offer > 0 && price > 0 && offer >= price) errors[`variant-${index}`] = 'Offer price must be lower than the regular price.';
    if (item.stockQty !== '' && (!Number.isInteger(Number(item.stockQty)) || Number(item.stockQty) < 0)) errors[`variant-${index}`] = 'Stock must be a whole number of 0 or more.';
  });
  return errors;
}

function optionalNotices(draft) {
  const notices = [];
  if (!clean(draft.Description)) notices.push('No description - the product page will show a short fallback message.');
  if (!draft.images.some((item) => clean(item))) notices.push('No image - the storefront placeholder will be used.');
  if (!draft.variants.some((item) => safeNumber(item.price) > 0 || safeNumber(item.discountPrice) > 0)) notices.push('No price - customers will see "Ask for price".');
  if (!draft.variants.some((item) => item.stockQty !== '')) notices.push('No stock quantity - availability will be shown as "Check availability".');
  if (!clean(draft.Warranty)) notices.push('No warranty information has been selected.');
  if (!draft.variants.some((item) => clean(item.ram) || clean(item.rom) || clean(item.color))) notices.push('No RAM, storage or colour options have been added.');
  return notices;
}

function Field({ label, error, help, wide, required, group = false, children }) {
  const Tag = group ? 'div' : 'label';
  return <Tag className={`product-field${wide ? ' product-field--wide' : ''}${error ? ' has-error' : ''}`}>
    <span>{label}{required && <b className="required-mark" aria-label="required"> *</b>}</span>
    {children}
    {error ? <small className="product-field__error"><CircleAlert size={13} />{error}</small> : help ? <small>{help}</small> : null}
  </Tag>;
}

function SuggestionInput({ value, onChange, options, placeholder = 'Type to search...', listId }) {
  return <>
    <input list={listId} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} autoComplete="off" />
    <datalist id={listId}>{mergeOptions(options, [value]).map((item) => <option key={item} value={item} />)}</datalist>
  </>;
}

function ColourInput({ value, onChange, listId }) {
  const [entry, setEntry] = useState('');
  const selected = splitColours(value);
  const options = mergeOptions(colourOptions, selected);
  const add = (rawValue = entry) => {
    const additions = splitColours(rawValue);
    if (!additions.length) return;
    onChange([...new Set([...selected, ...additions])].join(', '));
    setEntry('');
  };
  const remove = (colour) => onChange(selected.filter((item) => item !== colour).join(', '));
  return <div className="colour-entry">
    <div className="colour-entry__control">
      <input aria-label="Colour" list={listId} value={entry} onChange={(event) => setEntry(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ',') { event.preventDefault(); add(); } }} placeholder="Type a colour and press Enter" autoComplete="off" />
      <datalist id={listId}>{options.map((colour) => <option key={colour} value={colour} />)}</datalist>
      <button type="button" onClick={() => add()} disabled={!clean(entry)}>Add</button>
    </div>
    {selected.length > 0 && <div className="colour-entry__chips">{selected.map((colour) => <span key={colour}>{colour}<button type="button" onClick={() => remove(colour)} aria-label={`Remove ${colour}`}><X size={11} /></button></span>)}</div>}
  </div>;
}

function ProductPreview({ draft, mobile = false }) {
  const payload = productPayload(draft);
  const variant = payload.variants.find((item) => item.stockQty === null || item.stockQty > 0) || payload.variants[0] || {};
  const pricing = getPricing(payload, payload.variants.length ? variant : null);
  const image = payload.images[0] || PLACEHOLDER_IMAGE;
  const soldOut = payload.Stock_Qty === 0 || variant.stockQty === 0 || /out of stock|sold out/i.test(payload.Status);
  const canBuy = !soldOut && pricing.current > 0;
  const stockText = soldOut ? 'Out of stock' : payload.Stock_Qty === null ? 'Check availability' : `${payload.Stock_Qty} in stock`;
  return <article className={`storefront-review-preview${mobile ? ' is-mobile' : ' is-desktop'}`}>
    <header><span>{mobile ? 'Mobile website' : 'Desktop website'}</span><small>{mobile ? '390 px preview' : 'Storefront product page'}</small></header>
    <div className="storefront-review-preview__browser"><div className="storefront-review-preview__bar"><i /><i /><i /><b>LAABA PHONES</b></div><div className="storefront-review-preview__page">
      <div className="storefront-review-preview__image"><SmartImage src={image} alternatives={payload.images} alt="Product storefront preview" /></div>
      <div className="storefront-review-preview__copy"><small>{payload.Category || 'Category'} / {payload.Brand || 'Brand'}</small><h3>{payload.Product_Name || 'Your product name'}</h3><p className="preview-product-id">{payload.Product_ID || 'PRODUCT-ID'} · {payload.Condition}</p><strong>{pricing.current ? formatPrice(pricing.current) : 'Ask for price'}</strong>{pricing.discounted && <del>{formatPrice(pricing.regular)}</del>}
        <p className="preview-stock"><span />{stockText}</p>
        {(variant.ram || variant.rom || variant.color) && <div className="preview-options">{variant.ram && <span>{variant.ram}</span>}{variant.rom && <span>{variant.rom}</span>}{splitColours(variant.color).map((colour) => <span key={colour}>{colour}</span>)}</div>}
        {payload.Warranty && <p className="preview-warranty">✓ {payload.Warranty}</p>}
        <p className="preview-description">{payload.Description || 'Contact our team for complete product details and availability.'}</p>
        <div className="preview-actions"><button type="button" disabled={!canBuy}>Add to cart</button><button type="button" disabled={!canBuy}>Buy now</button></div>
      </div>
    </div></div>
  </article>;
}

function BasicsStep({ draft, update, errors, isNew, choices, regenerateId }) {
  return <section className="product-step"><div className="product-step__intro"><Package size={20} /><div><h3>Product essentials</h3><p>A name, brand and condition first. Add the price just below.</p></div></div><div className="product-form-grid">
    <Field label="Product name" error={errors.Product_Name} required wide><input autoFocus value={draft.Product_Name} onChange={event => update('Product_Name', event.target.value)} placeholder="e.g. Apple iPhone 16 Pro" /></Field>
    <Field label="Brand" error={errors.Brand} required><SuggestionInput listId="product-brand-suggestions" value={draft.Brand} onChange={value => update('Brand', value)} options={choices.brands} placeholder="Type a brand" /></Field>
    <Field label="Condition"><select value={draft.Condition} onChange={event => update('Condition', event.target.value)}><option value="">Confirm condition</option>{draft.Condition && !['Brand New', 'Used', 'Refurbished', 'Open Box'].includes(draft.Condition) && <option>{draft.Condition}</option>}<option>Brand New</option><option>Used</option><option>Refurbished</option><option>Open Box</option></select></Field>
    <Field label="Warranty"><SuggestionInput listId="product-warranty-suggestions" value={draft.Warranty} onChange={value => update('Warranty', value)} options={choices.warranties} placeholder="Optional warranty" /></Field>
    <Field label="Publishing status"><select value={draft.Status} onChange={event => update('Status', event.target.value)}>{['Active', 'Draft', 'Out of stock', 'Archived', 'Inactive', 'Hidden'].map(value => <option key={value}>{value}</option>)}</select></Field>
    <details className="editor-extra product-field--wide"><summary>More details: category, description & promotion</summary><div className="product-form-grid">
      <Field label="Category" error={errors.Category} required><SuggestionInput listId="product-category-suggestions" value={draft.Category} onChange={value => update('Category', value)} options={choices.categories} placeholder="Type a category" /></Field>
      <Field label="Product type" error={errors.Product_Type} required><SuggestionInput listId="product-type-suggestions" value={draft.Product_Type} onChange={value => update('Product_Type', value)} options={choices.productTypes} placeholder="Type a product type" /></Field>
      <Field label="Storefront promotion"><select value={draft.Featured} onChange={event => update('Featured', event.target.value)}><option value="">Standard product</option><option value="Yes">Featured product</option><option value="New">New arrival</option><option value="Deal">Best deal</option></select></Field>
      <Field label="Model number"><input value={draft.Model_Number} onChange={event => update('Model_Number', event.target.value)} placeholder="Optional" /></Field>
      <Field label="SKU"><input value={draft.SKU} onChange={event => update('SKU', event.target.value)} placeholder="Optional internal code" /></Field>
      <Field label="Product ID" error={errors.Product_ID} help="Created automatically. No need to change this."><div className="product-id-input"><input value={draft.Product_ID} readOnly aria-readonly="true" /><button type="button" disabled={!isNew} onClick={regenerateId}><Sparkles size={14} /> New ID</button></div></Field>
      <Field label="Description" help="Appears on the product page." wide><textarea rows="4" value={draft.Description} onChange={event => update('Description', event.target.value)} placeholder="Useful details for your customers." /></Field>
    </div></details>
  </div></section>;
}

function PricingStep({ draft, update, errors, quick, offer }) {
  const setVariant = (index, field, value) => update('variants', draft.variants.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item));
  const removeVariant = (index) => update('variants', draft.variants.length === 1 ? [blankVariant()] : draft.variants.filter((_, itemIndex) => itemIndex !== index));
  return <section className="product-step"><div className="product-step__intro"><DollarSign size={20} /><div><h3>{quick ? 'Change price & stock' : 'Options, price and stock'}</h3><p>{quick ? 'Update the numbers below, then tap Save. Leave stock empty when it is unknown.' : 'Enter price and stock below. Add options only when storage, colour or price differs. Blank stock means unknown; 0 means sold out.'}</p></div></div><div className="variant-builder"><div className="variant-builder__heading"><div><Layers3 size={18} /><span><strong>Product options</strong><small>Prices are optional. Multiple colours are saved as a comma-separated value.</small></span></div>{!quick && <button type="button" onClick={() => update('variants', [...draft.variants, blankVariant()])}><Plus size={15} /> Add option</button>}</div>
    {draft.variants.map((variant, index) => <article className="variant-row" key={index}><header><strong>{[variant.ram, variant.rom, variant.color].filter(Boolean).join(" / ") || "Option " + (index + 1)}</strong><span>{variant.stockQty === '' ? 'Stock not set' : safeNumber(variant.stockQty) > 0 ? `${Math.floor(safeNumber(variant.stockQty))} in stock` : 'Out of stock'}</span>{!quick && <button type="button" onClick={() => removeVariant(index)} aria-label={`Remove option ${index + 1}`}><Trash2 size={15} /></button>}</header><div>
      <Field label="Regular price (LKR)" error={errors[`variant-${index}`]} help="Optional"><input type="number" inputMode="decimal" min="0" step="any" autoFocus={quick && !offer && index === 0} value={variant.price} onChange={(event) => setVariant(index, 'price', event.target.value)} placeholder="0" /></Field>
      <Field label="Offer price (LKR)" help="Optional"><input type="number" inputMode="decimal" min="0" step="any" autoFocus={offer && index === 0} value={variant.discountPrice} onChange={(event) => setVariant(index, 'discountPrice', event.target.value)} placeholder="No offer" /></Field>
      <Field label="Stock quantity" error={errors[`variant-${index}`]} help="Empty = unknown; 0 = sold out"><input type="number" inputMode="numeric" min="0" step="1" value={variant.stockQty} onChange={(event) => setVariant(index, 'stockQty', event.target.value)} placeholder="Unknown" /></Field>
      <div className="offer-helper">
        {Number(variant.discountPrice) > 0 && Number(variant.price) > Number(variant.discountPrice) ? <span><Tags size={14} /> Customer saves {formatPrice(Number(variant.price) - Number(variant.discountPrice))} ({Math.round((1 - Number(variant.discountPrice) / Number(variant.price)) * 100)}%)</span> : <span>No offer set. Customers pay the regular price.</span>}
        {Number(variant.discountPrice) > 0 && <button type="button" onClick={() => setVariant(index, 'discountPrice', '')}>Remove offer</button>}
        <div><span>Quick discount</span>{[5, 10, 15, 20].map(percent => <button key={percent} type="button" disabled={!Number(variant.price)} onClick={() => setVariant(index, 'discountPrice', String(Math.round(Number(variant.price) * (100 - percent)) / 100))}>{percent}%</button>)}</div>
      </div>
      {!quick && <>
      <Field label="RAM"><SuggestionInput listId={`product-ram-suggestions-${index}`} value={variant.ram} onChange={(value) => setVariant(index, 'ram', value)} options={ramOptions} placeholder="Type RAM" /></Field>
      <Field label="Storage"><SuggestionInput listId={`product-storage-suggestions-${index}`} value={variant.rom} onChange={(value) => setVariant(index, 'rom', value)} options={storageOptions} placeholder="Type storage" /></Field>
      <Field label="Colour" group help="Type any colour name and press Enter. Add as many colours as needed."><ColourInput listId={`product-colour-suggestions-${index}`} value={variant.color} onChange={(value) => setVariant(index, 'color', value)} /></Field>
      <Field label="Variant SKU"><input value={variant.sku} onChange={(event) => setVariant(index, 'sku', event.target.value)} placeholder="Optional" /></Field>
      </>}
    </div></article>)}
  </div></section>;
}

function MediaStep({ draft, update, errors, accessKey, onUploadingChange }) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const removeImage = (index) => update('images', draft.images.filter((_, itemIndex) => itemIndex !== index));
  const makePrimary = (index) => update('images', [draft.images[index], ...draft.images.filter((_, itemIndex) => itemIndex !== index)]);
  async function upload(event) {
    const files = [...event.target.files];
    event.target.value = '';
    if (!files.length) return;
    const available = 8 - draft.images.length;
    if (available <= 0) { setUploadError('The gallery already has its maximum of eight images.'); return; }
    setUploading(true); onUploadingChange(true); setUploadError('');
    const uploaded = [];
    try {
      for (const file of files.slice(0, available)) {
        const result = await uploadProductImage(file, accessKey, draft.Product_ID || 'PRODUCT');
        uploaded.push(result.thumbnailUrl || result.url);
      }
      update('images', [...draft.images, ...uploaded].slice(0, 8));
      if (files.length > available) setUploadError(`Uploaded ${available} image${available === 1 ? '' : 's'}; the gallery limit is eight.`);
    } catch (error) {
      if (uploaded.length) update('images', [...draft.images, ...uploaded].slice(0, 8));
      setUploadError(`${error.message}${uploaded.length ? ` ${uploaded.length} earlier image${uploaded.length === 1 ? '' : 's'} finished uploading.` : ''}`);
    } finally { setUploading(false); onUploadingChange(false); }
  }
  return <section className="product-step"><div className="product-step__intro"><ImageIcon size={20} /><div><h3>Product images</h3><p>Images are optional and save directly to Google Drive. The first image is the storefront cover.</p></div></div>{errors.images && <p className="product-step-error"><CircleAlert size={15} />{errors.images}</p>}{uploadError && <p className="product-step-error" role="alert"><CircleAlert size={15} />{uploadError}</p>}<label className={`drive-upload-zone${uploading ? ' is-uploading' : ''}`}><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading || draft.images.length >= 8} onChange={upload} /><span>{uploading ? <LoaderCircle className="spin" size={25} /> : <UploadCloud size={25} />}</span><strong>{uploading ? 'Uploading to Google Drive...' : 'Choose product images'}</strong><small>JPG, PNG or WebP · up to 5 MB each · {draft.images.length}/8 saved</small></label><div className="image-url-entry"><label>Or paste an image link<input type="url" value={imageUrl} onChange={event => setImageUrl(event.target.value)} placeholder="https://..." /></label><button type="button" disabled={uploading || draft.images.length >= 8 || !imageUrl.trim()} onClick={() => { if (!/^https:\/\//i.test(imageUrl.trim())) { setUploadError('Use an https:// image link.'); return; } update('images', [...draft.images, imageUrl.trim()]); setImageUrl(''); setUploadError(''); }}>Add image link</button></div><div className="image-builder">{draft.images.map((image, index) => <article key={`${image}-${index}`}><div className="image-builder__preview"><SmartImage src={image || PLACEHOLDER_IMAGE} alternatives={draft.images} alt="" /></div><div><span>{index === 0 ? 'Primary image' : `Gallery image ${index + 1}`}</span><small>{index === 0 ? 'Shown on product cards and search results.' : 'Shown in the product gallery.'}</small>{index > 0 && <button type="button" className="image-make-primary" onClick={() => makePrimary(index)}>Make primary</button>}</div><button type="button" onClick={() => removeImage(index)} aria-label={`Remove image ${index + 1}`}><Trash2 size={15} /></button></article>)}</div>{!draft.images.length && <div className="builder-empty"><ImageIcon size={27} /><p>No product images yet</p><span>You can save now and add images later.</span></div>}</section>;
}

function ReviewStep({ draft, errors }) {
  const notices = optionalNotices(draft);
  const blocking = [...new Set(Object.values(errors))];
  return <section className="product-step review-step"><div className="product-step__intro"><Eye size={20} /><div><h3>Review the real storefront view</h3><p>Check both desktop and mobile previews. Optional gaps are clearly listed and will not stop saving.</p></div></div>
    {blocking.length > 0 ? <div className="review-errors"><CircleAlert size={20} /><div><strong>Complete the required information</strong><p>{blocking.join(' ')}</p></div></div> : <div className="review-ready"><Check size={18} /><div><strong>Required information is complete</strong><p>This product is ready to save to Google Sheets.</p></div></div>}
    {notices.length > 0 && <div className="smart-save-notice"><Sparkles size={19} /><div><strong>{notices.length} optional {notices.length === 1 ? 'detail is' : 'details are'} missing</strong><p>You can still save. The storefront will use sensible fallbacks.</p><ul>{notices.map((notice) => <li key={notice}>{notice}</li>)}</ul></div></div>}
    <div className="storefront-review-grid"><ProductPreview draft={draft} /><ProductPreview draft={draft} mobile /></div>
  </section>;
}

function ProductEditor({ product, isNew, quick, offer, accessKey, choices, existingIds, onClose, onSaved, online }) {
  const dialog = useRef(null);
  const [recovered, setRecovered] = useState(() => isNew && !product ? loadRecoveredDraft() : null);
  const [draft, setDraft] = useState(() => {
    const value = recovered || productToDraft(product);
    if (isNew) { value.Product_ID = uniqueRandomId(existingIds); delete value._revision; }
    return value;
  });
  const initial = useRef(JSON.stringify(draft));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [showAll, setShowAll] = useState(!quick);
  const [attempted, setAttempted] = useState(false);
  const errors = validateDraft(draft);
  const dirty = JSON.stringify(draft) !== initial.current;
  const locked = saving || uploading;
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  useEffect(() => {
    if (!isNew || !dirty) return;
    const timeout = setTimeout(() => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* Storage may be unavailable. */ } }, 450);
    return () => clearTimeout(timeout);
  }, [draft, dirty, isNew]);
  useEffect(() => { const warn = event => { if (dirty || locked) { event.preventDefault(); event.returnValue = ''; } }; window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn); }, [dirty, locked]);
  const update = (field, value) => setDraft(current => ({ ...current, [field]: value }));
  const requestClose = () => {
    if (locked) return;
    if (!isNew && dirty && !window.confirm('Discard these unsaved changes?')) return;
    if (isNew && dirty) { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { if (!window.confirm('Draft storage is unavailable. Close without saving?')) return; } }
    onClose();
  };
  async function publish(addAnother = false) {
    if (locked || !online) return;
    setAttempted(true);
    if (Object.keys(errors).length) { setShowAll(true); setError(Object.values(errors).join(' ')); return; }
    setSaving(true); setError('');
    try {
      const result = await saveProductToSheet(productPayload(draft), accessKey, isNew);
      if (!result.product) throw new Error('Saved, but the inventory response was incomplete. Close and refresh to check the saved product.');
      if (isNew) { try { localStorage.removeItem(DRAFT_KEY); } catch { /* Optional storage. */ } }
      onSaved(result.product, { title: isNew ? 'Product added' : offer ? 'Offer updated' : quick ? 'Price & stock updated' : 'Product updated', text: draft.Product_Name + ' · Changes saved successfully.' }, addAnother);
    } catch (saveError) { setError(saveError.message); setSaving(false); }
  }
  const props = { draft, update, errors: attempted ? errors : Object.fromEntries(Object.entries(errors).filter(([key]) => key.startsWith('variant-'))), accessKey, offer, onUploadingChange: setUploading };
  return <dialog ref={dialog} className={"advanced-product-editor daily-editor" + (!showAll ? " quick-editor" : "")} aria-labelledby="advanced-product-editor-title" onCancel={event => { event.preventDefault(); requestClose(); }}><div className="advanced-product-editor__shell">
    <header className="advanced-product-editor__header"><div><span className="admin-kicker">{offer ? 'Add or change an offer' : quick ? 'Quick change' : 'Product editor'}</span><h2 id="advanced-product-editor-title">{isNew ? product ? 'Duplicate product' : 'Add a new product' : product.Product_Name}</h2><p>{dirty ? isNew ? 'Draft recovery is available in this browser' : 'Unsaved changes' : quick ? 'Change only the numbers you need.' : 'Ready to edit'}</p></div><button type="button" disabled={locked} onClick={requestClose} aria-label="Close product editor"><X size={21} /></button></header>
    {recovered && <div className="draft-recovered"><Sparkles size={16} /><span>Your unfinished draft was recovered.</span><button type="button" disabled={locked} onClick={() => { const fresh = blankProduct(); fresh.Product_ID = uniqueRandomId(existingIds); setDraft(fresh); initial.current = JSON.stringify(fresh); setRecovered(null); try { localStorage.removeItem(DRAFT_KEY); } catch {} }}>Start fresh</button></div>}
    <div className="advanced-product-editor__body"><div className="product-editor-workspace">
      {error && <p className="admin-error" role="alert">{error}</p>}{!online && <p className="admin-error" role="status">You?re offline. Your changes are still here. Reconnect to save.</p>}
      <fieldset className="editor-fields" disabled={locked}>
        {showAll && <><div className="product-presets"><span>Start with</span>{[['Phone', 'Mobile', 'Smartphone'], ['Accessory', 'Accessories', 'Charger'], ['Tablet', 'Tablets', 'Tablet'], ['Watch', 'Wearables', 'Smartwatch'], ['Laptop', 'Laptops', 'Laptop']].map(([label, category, type]) => <button key={label} type="button" aria-pressed={draft.Category === category} onClick={() => setDraft(current => ({ ...current, Category: category, Product_Type: type }))}>{label}</button>)}</div><BasicsStep {...props} isNew={isNew} choices={choices} regenerateId={() => update('Product_ID', uniqueRandomId(existingIds))} /></>}
        <PricingStep {...props} quick={!showAll} />
        {!showAll && <><Field label="Publishing status"><select value={draft.Status} onChange={event => update('Status', event.target.value)}>{['Active', 'Draft', 'Out of stock', 'Archived', 'Inactive', 'Hidden'].map(value => <option key={value}>{value}</option>)}</select></Field><button type="button" className="admin-button admin-button--secondary" onClick={() => setShowAll(true)}>Edit all product details</button></>}
        {showAll && <><details className="editor-extra"><summary>Images <span>{draft.images.length} / 8</span></summary><MediaStep {...props} /></details><details className="editor-extra"><summary>Specifications & product highlights</summary><div className="product-form-grid">{[['Highlights', 'Highlights'], ['Display_Details', 'Display'], ['Performance_Details', 'Performance'], ['Camera_Details', 'Camera'], ['Battery_Details', 'Battery'], ['Connectivity_Details', 'Connectivity'], ['In_The_Box', 'In the box']].map(([key, label]) => <Field key={key} label={label}><textarea rows="3" value={draft[key]} onChange={event => update(key, event.target.value)} /></Field>)}<Field label="GSMArena link"><input type="url" value={draft.GSM_Arena_URL} onChange={event => update('GSM_Arena_URL', event.target.value)} /></Field></div></details><details className="editor-extra"><summary>Preview & optional details</summary><ReviewStep {...props} /></details></>}
      </fieldset>
    </div></div>
    <footer className="advanced-product-editor__footer"><button type="button" className="admin-button admin-button--secondary" disabled={locked} onClick={requestClose}>{isNew ? 'Keep draft & close' : 'Cancel'}</button><div>{isNew && <button type="button" className="admin-button admin-button--secondary" disabled={locked || !online} onClick={() => publish(true)}>Save & add another</button>}<button type="button" className="admin-button admin-button--publish" disabled={locked || !online} onClick={() => publish()}><Save size={16} />{saving ? 'Saving...' : uploading ? 'Uploading images...' : 'Save product'}</button></div></footer>
  </div></dialog>;
}

const isActive = product => (product.Status || 'Active').toLowerCase() === 'active';
const hasOffer = product => product.variants?.length ? product.variants.some(item => Number(item.discountPrice) > 0 && Number(item.discountPrice) < Number(item.price)) : Number(product.Discount_Price) > 0 && Number(product.Discount_Price) < Number(product.Price);
const stockOf = product => product.Stock_Qty === '' || product.Stock_Qty == null ? null : Number(product.Stock_Qty);
const updatedToday = product => {
  const date = new Date(product.Timestampup || product.Timestamp);
  return !Number.isNaN(date.valueOf()) && date.toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' }) === new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' });
};
const updatedLabel = product => {
  const date = new Date(product.Timestampup || product.Timestamp);
  return Number.isNaN(date.valueOf()) ? 'Not recorded' : date.toLocaleString('en-GB', { timeZone: 'Asia/Colombo', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function ProductActions({ product, onClose, onQuick, onOffer, onEdit, onDuplicate, onArchive, onRestore }) {
  const dialog = useRef(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const price = getPricing(product);
  return <dialog ref={dialog} className="product-action-sheet" aria-label={product.Product_Name + ' actions'} onCancel={event => { event.preventDefault(); onClose(); }}>
    <header><div><span>Choose an action</span><h2>{product.Product_Name}</h2><p>{price.current ? formatPrice(price.current) : 'Ask for price'} · {product.Status || 'Active'}</p></div><button onClick={onClose} aria-label="Close product actions"><X size={20} /></button></header>
    <div className="product-action-sheet__buttons"><button className="is-primary" onClick={onQuick}><DollarSign size={20} /><span><strong>Change price & stock</strong><small>Fast daily update</small></span><ArrowRight size={18} /></button><button onClick={onOffer}><Tags size={20} /><span><strong>{hasOffer(product) ? "Change or remove offer" : "Add an offer"}</strong><small>Offer price or a quick percentage discount</small></span><ArrowRight size={18} /></button><button onClick={onEdit}><Pencil size={20} /><span><strong>Edit product details</strong><small>Images, name, options and more</small></span><ArrowRight size={18} /></button><button onClick={onDuplicate}><Copy size={20} /><span><strong>Duplicate as draft</strong></span><ArrowRight size={18} /></button><button onClick={product.Status === "Archived" ? onRestore : onArchive}><Archive size={20} /><span><strong>{product.Status === "Archived" ? "Restore to storefront" : "Archive product"}</strong><small>{product.Status === "Archived" ? "Make this product visible again" : "Remove from the website; restore anytime"}</small></span><ArrowRight size={18} /></button></div>
  </dialog>;
}

function StatusConfirmation({ items, nextStatus, saving, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => { const element = dialog.current; element?.showModal(); return () => element?.close(); }, []);
  const archive = nextStatus === 'Archived';
  return <dialog ref={dialog} className="admin-confirm" aria-labelledby="status-confirm-title" onCancel={event => { event.preventDefault(); if (!saving) onCancel(); }}>
    <span className="confirm-icon">{archive ? <Archive size={25} /> : <Check size={25} />}</span>
    <h2 id="status-confirm-title">{archive ? 'Remove from the storefront?' : `Change status to ${nextStatus}?`}</h2>
    <p>{items.length === 1 ? items[0].Product_Name : `${items.length} selected products`}</p>
    <p>{archive ? 'The product stays in Archived. You can restore it anytime.' : nextStatus === 'Active' ? 'Customers will be able to see these products on the website.' : nextStatus === 'Out of stock' ? 'Products remain on the website, marked as unavailable.' : 'These products will be hidden from the website.'}</p>
    <footer><button className="admin-button admin-button--secondary" disabled={saving} onClick={onCancel}>Cancel</button><button className="admin-button admin-button--publish" disabled={saving} onClick={onConfirm}>{saving ? 'Saving…' : archive ? 'Confirm archive' : 'Confirm status change'}</button></footer>
  </dialog>;
}

export default function ProductManager({ products, accessKey, onChanged, onMessage, onBusyChange, refreshing, filters, onFiltersChange, online = true }) {
  const [query, setQuery] = useState('');
  const { status, category, sort } = filters;
  const setStatus = value => onFiltersChange({ status: value });
  const setCategory = value => onFiltersChange({ category: value });
  const setSort = value => onFiltersChange({ sort: value });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [choosing, setChoosing] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulkStatus, setBulkStatus] = useState('Active');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const locked = saving || refreshing || !online;
  useEffect(() => { onBusyChange(Boolean(editing || choosing || saving || confirmation)); return () => onBusyChange(false); }, [editing, choosing, saving, confirmation, onBusyChange]);
  useEffect(() => { setPage(1); setSelected([]); }, [query, status, category, sort]);
  const choices = useMemo(() => ({
    brands: mergeOptions(brandOptions, products.map(item => item.Brand)),
    categories: mergeOptions(categories, products.map(item => item.Category || item.category)),
    productTypes: mergeOptions(productTypes, products.map(item => item.Product_Type)),
    warranties: mergeOptions(warranties, products.map(item => item.Warranty)),
  }), [products]);
  const filtered = useMemo(() => products.filter(item => {
    const matchesQuery = [item.Product_ID, item.Product_Name, item.Brand, item.SKU, ...(item.variants || []).map(variant => variant.sku)].join(' ').toLowerCase().includes(query.trim().toLowerCase());
    const stock = stockOf(item);
    const matchesStatus = status === 'All' || (status === 'Active' ? isActive(item)
      : status === 'Offers' ? hasOffer(item) && isActive(item)
      : status === 'Low stock' ? stock !== null && stock > 0 && stock <= 3 && isActive(item)
      : status === 'Out of stock' ? stock === 0 || item.Status === 'Out of stock'
      : status === 'Updated today' ? updatedToday(item)
      : status === 'Missing price' ? !getPricing(item).current
      : status === 'Unknown stock' ? stock === null
      : item.Status === status);
    return matchesQuery && matchesStatus && (category === 'All' || (item.Category || item.category) === category);
  }).sort((a, b) => sort === 'name' ? a.Product_Name.localeCompare(b.Product_Name)
    : sort === 'stock' ? (stockOf(a) ?? Infinity) - (stockOf(b) ?? Infinity)
    : sort === 'price' ? getPricing(a).current - getPricing(b).current
    : (Date.parse(b.Timestampup) || 0) - (Date.parse(a.Timestampup) || 0) || a.Product_Name.localeCompare(b.Product_Name)), [products, query, status, category, sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / 25));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * 25, currentPage * 25);
  const selection = products.filter(product => selected.includes(product.Product_ID));
  const allPageSelected = visible.length > 0 && visible.every(product => selected.includes(product.Product_ID));
  const changePage = next => { setPage(next); setSelected([]); };
  const stats = [
    ['All', 'All products', products.length, Package],
    ['Active', 'Live products', products.filter(isActive).length, Check],
    ['Offers', 'Offers', products.filter(item => isActive(item) && hasOffer(item)).length, Tags],
    ['Low stock', 'Low stock', products.filter(item => isActive(item) && stockOf(item) > 0 && stockOf(item) <= 3).length, CircleAlert],
    ['Updated today', 'Updated today', products.filter(updatedToday).length, Sparkles],
  ];
  async function updateStatuses(items, nextStatus, confirmed = false) {
    if (!items.length || locked) return;
    if (!confirmed) { setConfirmation({ items, nextStatus }); return; }
    setSaving(true); setError('');
    try {
      const result = await setProductStatuses(items, nextStatus, accessKey);
      result.products.forEach(onChanged);
      setSelected([]); setConfirmation(null); onMessage({ title: nextStatus === 'Archived' ? 'Removed from the storefront' : nextStatus === 'Active' ? 'Product visibility updated' : 'Status updated', text: items.length + ' product' + (items.length === 1 ? '' : 's') + ' changed to ' + nextStatus + '.' });
    } catch (error) { setConfirmation(null); setError(error.message + ' Refresh inventory before retrying.'); }
    finally { setSaving(false); }
  }
  function exportInventory() {
    const headers = ['Product ID', 'Name', 'Brand', 'Category', 'Status', 'Price LKR', 'Stock', 'Updated'];
    const cell = value => '"' + String(value ?? '').replace(/^[=+@-]/, "'" + '$&').replace(/"/g, '""') + '"';
    const csv = [headers, ...filtered.map(product => [product.Product_ID, product.Product_Name, product.Brand, product.Category || product.category, product.Status, getPricing(product).current || '', stockOf(product), product.Timestampup])].map(row => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a'); link.href = url; link.download = 'laaba-inventory-' + new Date().toISOString().slice(0, 10) + '.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="smart-product-library daily-library" aria-labelledby="product-library-title">
    <div className="inventory-welcome"><span>READY FOR THE DAY</span><h2>Small updates. Business as usual.</h2><p>Keep your prices, offers and stock in sync, in just a few taps.</p></div><div className="inventory-command"><h2 id="product-library-title">Products <span>{products.length}</span></h2><div><button className="export-inventory" onClick={exportInventory} disabled={!filtered.length} aria-label="Export view"><Download size={18} /></button><button className="add-inventory" disabled={locked} onClick={() => setEditing({ product: null, isNew: true, key: Date.now() })} aria-label="Add new product"><Plus size={19} /> Add product</button></div></div>
    <div className="inventory-tabs" aria-label="Inventory views">{stats.map(([value, label, count]) => <button key={value} aria-pressed={status === value} onClick={() => setStatus(value)}>{label}<span>{count}</span></button>)}</div>
    {error && <p className="admin-error" role="alert">{error}</p>}
    <div className="product-library-toolbar"><div className="admin-search"><Search size={18} /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search name, brand, ID or SKU" aria-label="Search products" />{query && <button onClick={() => setQuery('')} aria-label="Clear product search"><X size={15} /></button>}</div><button className="filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(value => !value)}>Filters{category !== 'All' || status !== 'All' ? ' *' : ''}</button></div><div className="inventory-filter-panel" hidden={!filtersOpen}><select value={category} onChange={event => setCategory(event.target.value)} aria-label="Filter product category">{['All', ...new Set(products.map(item => item.Category || item.category).filter(Boolean))].map(item => <option key={item} value={item}>{item === 'All' ? 'All categories' : item}</option>)}</select><select value={status} onChange={event => setStatus(event.target.value)} aria-label="Filter product status">{['All', 'Active', 'Offers', 'Low stock', 'Out of stock', 'Unknown stock', 'Missing price', 'Updated today', 'Draft', 'Archived', 'Inactive', 'Hidden'].map(item => <option key={item} value={item}>{item === 'All' ? 'All statuses' : item}</option>)}</select><select value={sort} onChange={event => setSort(event.target.value)} aria-label="Sort products"><option value="updated">Recently updated</option><option value="name">Name A-Z</option><option value="stock">Lowest stock</option><option value="price">Lowest price</option></select></div>
    {selection.length > 0 && <div className="inventory-bulk" role="region" aria-label="Selected products"><strong>{selection.length} selected</strong><label>Change status<select aria-label="Bulk publishing status" value={bulkStatus} onChange={event => setBulkStatus(event.target.value)}><option>Active</option><option>Draft</option><option>Out of stock</option><option>Archived</option></select></label><button className="admin-button" disabled={locked} onClick={() => updateStatuses(selection, bulkStatus)}>{saving ? 'Saving...' : 'Apply status'}</button><button className="admin-button admin-button--quiet" onClick={() => setSelected([])} disabled={saving}>Clear selection</button></div>}
    {visible.length ? <><div className="inventory-list-meta"><span>{filtered.length} results</span><label><input type="checkbox" aria-label="Select this page" checked={allPageSelected} disabled={locked} onChange={event => setSelected(event.target.checked ? visible.map(product => product.Product_ID) : [])} /> Select page</label></div><div className="inventory-grid">{visible.map(product => { const price = getPricing(product); const stock = stockOf(product); return <article key={product.Product_ID} className={'inventory-card' + (selected.includes(product.Product_ID) ? ' is-selected' : '')} aria-label={product.Product_Name} onClick={event => { if (!locked && !event.target.closest('button,input,summary,details')) setChoosing(product); }}>
      <button className="inventory-photo" disabled={locked} onClick={() => setChoosing(product)} aria-label={'Open ' + product.Product_Name}><SmartImage src={product.images?.[0] || product.Image_URL1 || PLACEHOLDER_IMAGE} alternatives={product.images} alt={product.Product_Name} imageWidth={200} sizes="96px" /></button>
      <div className="inventory-card-info">{hasOffer(product) && <span className="inventory-offer-badge">OFFER</span>}<button className="inventory-name" disabled={locked} onClick={() => setChoosing(product)}>{product.Product_Name}</button><span className="inventory-variant">{product.Brand}{product.variants?.length > 1 ? ' / ' + product.variants.length + ' variants' : product.variants?.[0] ? ' / ' + [product.variants[0].ram, product.variants[0].rom].filter(Boolean).join(' / ') : ''}</span><div className="inventory-price">{price.from && <small>From </small>}{price.current ? formatPrice(price.current) : 'Ask for price'}{price.discounted && <del>{formatPrice(price.regular)}</del>}</div></div>
      <input className="inventory-select" type="checkbox" aria-label={'Select ' + product.Product_Name} checked={selected.includes(product.Product_ID)} disabled={locked} onChange={event => setSelected(current => event.target.checked ? [...current, product.Product_ID] : current.filter(id => id !== product.Product_ID))} />
      <div className="inventory-card-bottom"><div className="inventory-availability"><span className={isActive(product) ? 'status-live' : ''}>{product.Status || 'Active'}</span><small className={stock !== null && stock <= 3 ? 'stock-low' : ''}>{stock === null ? 'Stock not set' : stock === 0 ? 'Sold out' : stock + ' in stock'}</small></div><button className="inventory-offer" disabled={locked} onClick={() => setEditing({ product, isNew: false, quick: true, offer: true, key: Date.now() })} aria-label={(hasOffer(product) ? "Edit offer for " : "Add offer for ") + product.Product_Name}><Tags size={14} /> Offer</button><button className="inventory-quick" disabled={locked} onClick={() => setEditing({ product, isNew: false, quick: true, key: Date.now() })} aria-label={'Quick update ' + product.Product_Name}><Pencil size={14} /> Price & stock</button><details className="product-more"><summary aria-label={'More actions for ' + product.Product_Name}>...</summary><div><button disabled={locked} onClick={event => { event.currentTarget.closest('details').open = false; setEditing({ product, isNew: false, key: Date.now() }); }}>Edit all details</button><button disabled={locked} onClick={event => { event.currentTarget.closest('details').open = false; setEditing({ product: { ...product, Product_ID: '', Product_Name: product.Product_Name + ' Copy', Status: 'Draft' }, isNew: true, key: Date.now() }); }}>Duplicate product</button><button disabled={locked} onClick={event => { event.currentTarget.closest('details').open = false; updateStatuses([product], product.Status === 'Archived' ? 'Active' : 'Archived'); }}>{product.Status === 'Archived' ? 'Restore product' : 'Archive product'}</button><small>Updated {updatedLabel(product)}</small></div></details></div>
    </article>; })}</div></> : <div className="smart-product-empty"><Package size={32} /><h3>{products.length ? 'No matching products' : 'Your new inventory starts here'}</h3><p>{products.length ? 'Try another search or clear your filters.' : 'Add your first product. The portal handles the sheet structure for you.'}</p>{products.length > 0 && <button onClick={() => { setQuery(''); setStatus('All'); setCategory('All'); }}>Clear filters</button>}</div>}
    <footer className="smart-product-library__footer"><span>{filtered.length ? (currentPage - 1) * 25 + 1 : 0} - {Math.min(currentPage * 25, filtered.length)} of {filtered.length} products</span><div className="inventory-pagination"><button disabled={currentPage <= 1} onClick={() => changePage(currentPage - 1)} aria-label="Previous page"><ArrowLeft size={16} /></button><span>Page {currentPage} of {totalPages}</span><button disabled={currentPage >= totalPages} onClick={() => changePage(currentPage + 1)} aria-label="Next page"><ArrowRight size={16} /></button></div></footer>
    {choosing && <ProductActions product={choosing} onClose={() => setChoosing(null)} onQuick={() => { setEditing({ product: choosing, isNew: false, quick: true, key: Date.now() }); setChoosing(null); }} onOffer={() => { setEditing({ product: choosing, isNew: false, quick: true, offer: true, key: Date.now() }); setChoosing(null); }} onRestore={() => { updateStatuses([choosing], "Active"); setChoosing(null); }} onEdit={() => { setEditing({ product: choosing, isNew: false, key: Date.now() }); setChoosing(null); }} onDuplicate={() => { setEditing({ product: { ...choosing, Product_ID: '', Product_Name: choosing.Product_Name + ' Copy', Status: 'Draft' }, isNew: true, key: Date.now() }); setChoosing(null); }} onArchive={() => { updateStatuses([choosing], 'Archived'); setChoosing(null); }} />}
    {confirmation && <StatusConfirmation {...confirmation} saving={saving} onCancel={() => setConfirmation(null)} onConfirm={() => updateStatuses(confirmation.items, confirmation.nextStatus, true)} />}
    {editing && <ProductEditor online={online} key={editing.key} {...editing} accessKey={accessKey} choices={choices} existingIds={products.map(item => item.Product_ID)} onClose={() => setEditing(null)} onSaved={(payload, message, addAnother) => { onMessage(message); onChanged(payload); setEditing(addAnother ? { product: null, isNew: true, key: Date.now() } : null); }} />}
  </section>;
}
