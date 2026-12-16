
<<<<<<< HEAD
=======
Laaba Phones storefront for pre-owned devices in Gampaha. React + Vite; the original Google Sheets Products catalog and Google Apps Script backend are retained.

## Local development

```sh
npm ci
npm run dev
```

## Verification and build

```sh
npm run test:laaba
npm run build
npm run seo:audit
```

The focused browser suite covers condition/brand/budget/stock filtering, device details, cart persistence and WhatsApp destination, all supplied review texts, mobile navigation, and public/admin routes. It uses test catalog responses and never writes to the live Sheet.

Build output is in `dist/`. Public routes include readable HTML, catalogue content and structured data before the interactive storefront loads. The build includes the SEO audit. Netlify and Cloudflare settings serve real 404s for missing URLs.

The canonical domain defaults to `https://laabaphones.com`. See [SEO-DEPLOYMENT.md](SEO-DEPLOYMENT.md) for deployment, Search Console verification and the optional Google Sheets refresh trigger. Rebuild and redeploy after catalogue changes; a browser refresh does not update deployed HTML.

## Business details

- Laaba Phones, Gampaha
- 3XRR+GW8, Ja Ela-Ekala-Gampaha-Yakkala Hwy, Gampaha
- Phone / WhatsApp: 077 901 9714
- Supplied closing time: 8:30 PM. Opening times are not assumed.
- Google Maps business ID: 1920491911681389002

Shared contact and catalog settings are in `src/config.js`. The provided logo is `public/laaba-logo.png`.

## Catalog and pre-owned devices

The existing API and CSV URLs remain the defaults; `.env.example` documents overrides. Conditions come from each product's actual `Condition` field: Used, Pre-Owned, Second Hand, or Refurbished are included by the pre-owned filter. Missing conditions are shown under “Condition to confirm,” never assumed new or used.

Optional fields `Battery_Health`, `Repair_History`, and `Included_Accessories` are read when supplied. The product page displays available battery health and warranty and provides a WhatsApp request for exact device photos and condition details. Catalog photos are not claimed to show the specific used device.

Prices, product availability and variants remain connected to the existing catalog. The cart sends an order enquiry to Laaba Phones' WhatsApp number; payment and delivery are confirmed by the store. Existing card/Koko estimates are retained from the original application and should be confirmed by the business before launch.

The original backend authentication remains in place. This work does not deploy or modify the shared Apps Script or write to the Google Sheet.

## Exchange suggestions

The exchange form loads its local suggestion directory when opened. Model names come from the [GSMArena Mobile Devices Catalog SQL dataset by ibrahimrvx (MIT)](https://www.kaggle.com/datasets/ibrahimrvx/gsmarena-mobile-devices-catalog-sql). Colour names include entries from the [GSMArena Mobile Devices dataset by msainani (CC0)](https://www.kaggle.com/datasets/msainani/gsmarena-mobile-devices). Live phone listings and their variants supplement these suggestions. Customers can enter an unlisted value in any field.

## Happy customers gallery

The homepage, Why Laaba Phones page and `/happy-customers` autoplay all 80 saved Facebook album photos. Desktop shows four photos and mobile shows two, with swipe, arrows, pause and keyboard controls. Autoplay pauses offscreen, in a hidden tab and on hover/focus; reduced motion starts paused. Each local WebP photo links to its original on Facebook.

To refresh the album after the Page adds or removes photos, run `npm run sync:customer-photos` with Chrome installed, then rebuild. The sync checks the photo count against the original post before replacing the manifest.

## Customer reviews

`src/data/reviews.json` contains 28 supplied review entries, including multiple different entries from a few authors. The short Hirantha Dias review and an exact duplicate were removed at the client?s request. Wording, spelling, emoji and translated text are retained. Google interface controls are omitted; truncated entries link to the business's Google Maps listing.

The supplied Google snapshot reports 5.0 from 42 reviews. Only the 29 provided entries are reproduced; no missing reviews are invented. Relative dates are labeled as captured dates, and the rating is identified as a snapshot. This is not a live Google review feed or a reviews-sheet integration: no separate reviews tab was supplied. Add future verified entries to the JSON file. No reviewer images were supplied, so cards use initials rather than invented portraits.

## Design

The Laaba Phones layout uses warm ivory, charcoal and yellow-green accents, a responsive device hero, brand navigation, budget shortcuts, live product collections, a used-device buying checklist, Google-style review cards, store details and FAQs. Reduced-motion preferences and keyboard navigation are supported.

# Laaba-Phones-Website


## Location slideshow
The home hero has three slides: one randomly selected local video, the business-provided 10,000+ customer message, and live catalog devices. The hero slides advance using manual controls. The customer and review sections have their own autoplay controls and respect reduced-motion preferences.


The live 3D map loads automatically on arrival, with real Gampaha buildings and the exact store pin. Its style is bundled locally and the tile host is preconnected. A small loading indicator keeps the map visible as it renders; Google Maps is available as a manual alternative; slow or failed 3D loads offer retry controls without switching the selected view. Mobile rendering caps pixel density and disables gesture handling so swipes scroll the page. A gentle camera orbit runs only while the map is visible, respects reduced motion, and has a pause control. The hero remains independent of the map.

The Google-style review carousel includes all 28 supplied review entries, advances every five seconds, and pauses on hover, focus, touch, when off-screen, or in a hidden tab. Reduced-motion preferences disable autoplay. Search, manual arrows, and an all-reviews grid are available. The 5.0 / 42 rating is explicitly identified as the supplied capture, not a live Google API feed.

The home hero randomly selects one of the three locally hosted `public/assets/Videos/hero video*.mp4` files on each page load. Only the selected video is requested, after the initial document load. The 3D Gampaha map sits after the upgrade advice and starts loading as the visitor approaches it; the accessories feature precedes the simple Why Laaba Phones section and map. Header search suggests matching products from the current Google Sheet catalog and submits a trimmed query to `/shop`.
>>>>>>> 75a095b (Add customer slideshows and crawlable Gampaha storefront SEO)
