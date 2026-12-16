# Laaba Phones search and deployment

The canonical production origin is **https://laabaphones.com**. It is the default in the application and build; `.env.example` also specifies it. Preview URLs do not become canonical by accident. Do not override `VITE_SITE_URL` with a preview hostname. Redirect HTTP and `www.laabaphones.com` to HTTPS on the bare domain in the hosting/domain configuration.

## Build and validate

Use Node 22 or later, then run:

```sh
npm ci
npm run test:laaba
npm run build
```

The build fetches the public Apps Script catalogue, with the published Google Sheet CSV as its fallback. Both sources are read-only. If neither live source is usable, the build fails instead of publishing old prices from a local cache. `npm run build` includes `seo:audit`; the audit can also be run separately.

Every public route has readable initial HTML, its own title/description, an absolute canonical, social metadata and relevant structured data. Product and category pages contain actual catalogue links and prices before JavaScript runs. The interactive application starts with the page's catalogue snapshot and refreshes from the live sources. A slow or failed request does not erase the product or briefly mark it noindex. The snapshot is labelled when live stock is unavailable.

The catalogue snapshot is a build-time capture. It is **not** a live server-rendered feed. Keep the deployed build current with the refresh setup below. JavaScript refreshes stock for visitors, but cannot by itself update HTML already deployed for crawlers.

Generated files include:

- `sitemap.xml`: canonical, indexable pages only. Article modification dates reflect editorial changes; product dates are not invented from the build time.
- `robots.txt`: permits crawling and advertises the sitemap. Admin/cart pages use noindex rather than blocking crawlers from seeing that directive.
- Product, category, brand, local collection, store and article HTML.
- `404.html`: a noindex page returned with HTTP 404 for missing routes.
- `seo-manifest.json`: build source, fetch timestamp and page inventory for auditing.
- `catalog-snapshot.json`: the complete public catalogue, used to keep search and navigation available if both Google sources fail.

The Cloudflare configuration uses automatic clean HTML URLs and `404-page` handling. Do not restore the old SPA homepage fallback: it turns missing products into soft 404s. Netlify uses clean URLs and a 404 fallback too. `/about` redirects to `/stores/gampaha`. Existing `.html` brand links resolve to their clean canonical URLs. Empty brand collections remain accessible but are excluded from the sitemap and marked noindex.

For a production routing check, run Cloudflare locally in one terminal and the checks in another:

```sh
npx wrangler dev --port 8787 --local
npm run test:seo-production
```

These checks request every generated route, verify 404s/redirects, read key pages with JavaScript disabled, interrupt the live catalogue to test the snapshot, and capture desktop/mobile customer sections. They do not publish anything. `SEO_TEST_URL` can override the local server URL for a deployed-site check.

## Keep Google Sheets and deployed HTML aligned

An optional trigger is included in `Code.gs`. It checks the public catalogue every 15 minutes and requests a new build if the data changed, or once a day even if it did not.

1. Configure a private build/deploy hook that runs this repository's `npm run build` and publishes `dist/` only when successful. Use a Netlify build hook, Cloudflare Pages deploy hook, or a private CI endpoint that builds and deploys the Cloudflare Worker. A Worker asset deployment alone does not create a Sheets trigger.
2. Copy the updated `Code.gs` into the existing Apps Script project. Preserve the current script properties and authentication configuration.
3. Add `SEO_DEPLOY_HOOK_URL` in Apps Script **Script Properties**. Keep the hook secret; never put it in a `VITE_` variable, the public Sheet or a committed file.
4. Run `setupSeoRefresh()` once in the Apps Script editor and authorize the scheduled job. It creates the time trigger and requests the first build. It checks changes made through either the admin UI or the Sheet.
5. Verify a completed hosting build and its `seo-manifest.json`. Enable hosting build-failure alerts. A successfully accepted webhook does not mean the build itself succeeded.

The trigger and hosting hook are not activated by a local Git commit. Until they are configured, rebuild and redeploy after catalogue changes. New products require a successful deployment before their direct public URLs exist; removed products return 404 after the next deployment. No live Apps Script, Sheet, hosting configuration or Search Console property was changed by this local work.

## Search visibility after deployment

1. Verify the `laabaphones.com` domain property in Google Search Console using the real DNS verification record supplied for that account.
2. Submit `https://laabaphones.com/sitemap.xml`. Inspect the homepage, `/stores/gampaha`, `/iphones-gampaha`, `/google-pixel-gampaha`, one product and the Pixel 10 guide. Check the live test's fetched HTML and canonical.
3. Use Google's Rich Results Test for a product and article. Prices and condition must match the actual listing. No review ratings, shipping promises, return policy, stock claims or opening schedule have been fabricated to fill optional fields.
4. Keep the Google Business Profile's name, address, phone, domain and actual opening hours accurate. Add current shop photos and request honest reviews from real customers. Business Profile access is required to make those changes.
5. Track indexed pages, local queries, clicks, impressions and enquiries in Search Console. Review results over time; do not equate publication with indexing or ranking. Recheck the site's mobile performance against the deployed domain.

The two local collections cover distinct shopping needs and use live products: iPhones and Google Pixel phones in Gampaha. Eleven articles support useful buying questions, including Pixel 10 availability enquiries. There are no duplicate pages for swapped keyword order or misspellings such as “gapaha.” FAQs are visible and mirrored by schema; a retail store should not expect Google's restricted FAQ rich result merely because FAQ markup is present.

SEO, AEO and GEO all depend on useful, accessible, accurate content. The site includes clear answers, consistent business identity, related links and Product/Offer, ElectronicsStore, Organization, WebSite, BreadcrumbList and BlogPosting data. No markup or file guarantees AI citations or a first-place Google ranking. See Google's [JavaScript SEO guidance](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics), [product markup guidance](https://developers.google.com/search/docs/appearance/structured-data/product) and [generative search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

## Content maintenance

Use the full **Laaba Phones** name in visible copy. Update articles in `src/data/buyingGuides.js` and `src/data/localBuyingGuides.js`; set `dateModified` when their content materially changes. Confirm warranty terms with the business before changing the existing supplied warranty wording. Manufacturer references accompany the relevant guides.

The Sheet currently contains two separate OPPO A5x records with matching condition/capacities and different prices. The site retains both records and distinguishes their metadata with listing references. The business should check whether both records are intended; this work does not merge or delete live stock.

All three customer sections rotate through the 80 photos in the saved Facebook album. Local WebP files keep the slideshow independent of Facebook login/cookie availability. The original Facebook post remains expandable on the homepage and Why Laaba Phones page. Browsers cannot control slides inside Facebook's cross-origin iframe. Run `npm run sync:customer-photos`, review the refreshed album, then rebuild to include later Facebook additions.
