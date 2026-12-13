# Deployment

1. Set `VITE_SITE_URL` to Laaba's final HTTPS domain in the hosting environment.
2. Keep the existing Google Sheet and Apps Script environment variables until the catalog is migrated.
3. Run `npm run build` and `npm run seo:audit`.
4. Publish `dist/` using the included Netlify or Cloudflare configuration.
5. Confirm direct product URLs, the Google Maps listing, WhatsApp contact, and payment estimates before launch.

The build creates Laaba product/brand metadata pages with the same application assets and current catalog data. The previous DPK location guide pages are removed. A sitemap is generated only when the final domain is configured. Runtime canonical URLs default to the current origin for local previews.

No deployment was performed as part of the local redesign.

Cloudflare Worker name: laaba-phones-website. The Worker uses assets.not_found_handling = single-page-application. Do not add a /* to /index.html catch-all to public/_redirects: Cloudflare rejects that rule as an infinite loop. Netlify keeps its separate fallback in netlify.toml.
