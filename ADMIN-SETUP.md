# Laaba Phones: new inventory setup

The complete script is **Code.gs** in this folder. Copy the entire file, replacing the old Apps Script code.

Already configured:

- Spreadsheet: `1NJiS6iONYeH4uzWNO6NDtTyw0dpGVTvQlRVP4HuQwT8`
- Image folder: `1XCmFoSKQl5lC4pMukSo49RUSovJzBg7M`
- Published CSV: the new link you supplied, configured in `src/config.js` and `.env.example`.

## Deploy the script

1. Open the new Google Sheet. Choose **Extensions > Apps Script**.
2. Replace **Code.gs** with the complete local file and save it.
3. In **Project Settings > Script properties**, add `ADMIN_PASSWORD` with your chosen password of at least 12 characters. Keep this password for signing in to the admin portal. If this project already has your configured password hash, this step is only needed to change the password.
4. Select **setupAdmin** in the function dropdown and click **Run**. Approve Sheets and Drive access using the account that will deploy the script. The script verifies access to the supplied folder, stores a password hash, removes the plaintext password property, and replaces any old image-folder property.
5. Choose **Deploy > New deployment > Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then deploy.
6. Copy the deployed URL ending in **/exec** and send it back to connect the website. If updating an existing deployment, use **Manage deployments > Edit > New version > Deploy**.

The URL in `src/config.js` and `.env.example` is the existing deployment. **Deploy the updated version 7 `Code.gs` to that deployment to enable remembered device sessions.** Version 6 remains usable for a single visit, but cannot remember devices. If your host overrides `VITE_GOOGLE_APPS_SCRIPT_URL`, keep it pointed at the same deployment. Do not put passwords, session tokens or private push keys in a `VITE_` variable.

## Trusted devices

Leave **Keep me signed in on this device** checked on the shop’s own phones and computers. A random, revocable device token is saved; the password is never stored in browser storage. Trusted sessions last 90 days and renew when the portal is reopened. Uncheck it on shared devices for a tab-only session lasting 12 hours. Clearing browser storage, changing the password or 90 days of inactivity requires signing in again. A newly installed app may require its own first login.

**Sign out** revokes the current token and unsubscribes this device from notifications. If the service is offline, reconnect to complete sign-out. To revoke every device, change `ADMIN_PASSWORD` in Script properties and run `setupAdmin` again. Existing product data is preserved.

## Sheet and image behaviour

The script defaults to the **first tab**, matching the supplied CSV without a tab ID. On an empty sheet, it adds the required headers. Existing product rows and custom columns are preserved; an unrecognised header layout produces an error instead of overwriting it. Keep the product tab first, and publish that tab to CSV. If using a named tab, set `PRODUCT_SHEET_NAME` and update the published CSV link to match it.

The layout is `Product_ID`, `Data(json)`, `Description`, `Image_URL1` through `Image_URL8`, and `Timestampup`. Use the portal to edit product details; there is no need to type JSON yourself.

Images upload into the supplied Drive folder. The script makes each uploaded image viewable by link and reports a sharing failure instead of returning an unusable image. Existing image URLs are retained; changing the folder does not move older files.

## Daily use

- **On phones:** Products appear in a two-column grid. Tap a product image or name to choose **Change price & stock** or **Edit product details**. The direct **Price & stock** button remains on each card for the fastest daily change.
- **Mobile menu:** Tap the top-right menu for category, status and sort filters, install guidance, refresh, storefront access and sign out.
- **Quick update:** change a product's option prices, offer prices, stock and publishing status.
- **Offers:** tap **Offer** directly on a product. Enter an offer price or tap 5%, 10%, 15% or 20%; the customer saving appears immediately. **Remove offer** clears the discount when saved. The **Offers** view shows active products with any discounted option.
- **Confirmations:** successful saves, additions, offer changes and archive/restore actions show a dismissible popup. Failed saves keep the form and entered values. Offline saves are disabled until connectivity returns.
- **Add new product:** name and brand, phone defaults, automatic product ID, optional images and specifications. **Save & add another** opens a fresh form.
- **Filters:** active, draft, archived, low stock, sold out, unknown stock, missing price and updated today. Recent updates appear first; use pagination for larger inventories.
- **Bulk status:** select products on a page, choose a status, and apply it. Restore an archived product by setting it to **Active**.
- **Stock:** blank means unknown; `0` means sold out. If any option's stock is unknown, the total stays unknown.
- **Draft recovery:** unfinished new products can be kept in the current browser. Editing an existing product requires saving before leaving.
- **Export view:** downloads the currently filtered inventory as CSV. This is a summary export, not a full database backup.

The admin reloads inventory every minute while visible and pauses automatic refresh during editing. Manual **Refresh inventory** reloads the authenticated sheet, including drafts and archived products. Stale edits are rejected: close the editor, refresh, and reopen the product.

## Install on a phone

The admin has its own installable app manifest and home-screen icons using the original Laaba logo. Use **App & reminders** or the top-right menu, then **Install on your phone**. On Android, choose **Install workspace** when offered, or use the browser’s **Install app** menu. On iPhone, open the admin page in Safari, tap **Share > Add to Home Screen > Add**. The menu includes English and Sinhala instructions. Installation and push require HTTPS (localhost is supported for development).

Each production build writes a new `admin-version.json`. An open admin checks it every minute and when brought back online or into view. It reloads a new version automatically after any editor closes; installed users do not need to reinstall. The service worker does not cache private inventory, passwords or admin responses. A short offline screen asks users to reconnect before editing.

The storefront also refreshes while open. On the same device, an admin save immediately tells an open storefront tab to refresh. Other open devices refresh on return to the tab or on the regular one-minute poll; a newly opened page reads the live API. Once the new API is connected, it reads directly from the sheet, with the published CSV as fallback. Google's published CSV can lag behind sheet edits. Static SEO pages need a website rebuild; the optional `setupSeoRefresh` function supports a private hosting build hook.

## Daily notifications: 8:30 AM and 8:50 AM

The reminders ask staff to check prices, offers and stock, every day in **Asia/Colombo**. In the menu, **Remind me while the portal is open** works immediately after the website is deployed, without a push server. These are in-app popups, only while a signed-in portal is visible. They are not background phone notifications.

For notifications with the app closed, the included Cloudflare Worker needs these one-time steps:

1. Deploy version 7 `Code.gs` and sign in again to obtain a device token.
2. Use Node 22 or newer. In this project run `npx wrangler kv namespace create ADMIN_PUSH`. Add the returned namespace ID to `wrangler.json` as `"kv_namespaces": [{ "binding": "ADMIN_PUSH", "id": "YOUR_NAMESPACE_ID" }]`. Keep the existing assets binding and cron configuration.
3. Run `npm run admin:push-keys` once. It writes `.dev.vars`, which Git ignores, and refuses to overwrite an existing file. Add `ADMIN_API_URL=YOUR_EXISTING_APPS_SCRIPT_EXEC_URL` to that file. Keep the key pair stable so installed devices remain subscribed.
4. Run `npx wrangler secret bulk .dev.vars` to configure `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` and `ADMIN_API_URL` on the Worker. Never put the private key in client code or Git.
5. Run `npm run build` and deploy with `npx wrangler deploy`. This deploys the existing site’s static assets together with `/api/admin-push/*`. The cron expressions `0 3 * * *` and `20 3 * * *` are UTC, corresponding to 8:30 and 8:50 AM in Sri Lanka.
6. Open the admin on each device, choose **Daily reminders > Enable daily notifications**, and allow notifications. On iPhone/iPad (iOS 16.4+), first install and open the Home Screen app. Verify delivery on a real phone at both scheduled times.

Until these bindings and secrets are configured, the UI explicitly says background notifications need server setup. A static-only host such as Netlify supports the portal, installation and in-app reminders; background notifications require hosting this Worker on the same origin under `/api/admin-push/*` or implementing an equivalent server.

Delivery time can vary with network connectivity, phone power settings, Focus modes and push services. Messages expire after five minutes rather than arriving hours late. Notification clicks open or focus the admin portal. Invalid endpoints are removed; subscriptions expire after 90 days without being renewed by opening the portal. Only generic reminders are stored/sent, not inventory or passwords. The worker uses the maintained `@block65/webcrypto-web-push` library; no custom push encryption is implemented.

References: [Cloudflare cron triggers (UTC)](https://developers.cloudflare.com/workers/configuration/cron-triggers/), [Apple Home Screen web push](https://webkit.org/blog/13878/), [Web Push library](https://github.com/block65/webcrypto-web-push).

## Local verification

```sh
npm run test:admin-backend
npm run test:laaba
npm run build
```

Browser tests use a fake deployment and mocked products; they never write to your Google Sheet or Drive. Live uploads and Google deployment permissions must be checked after deploying the script. A genuinely empty new sheet is supported and will not reuse the old spreadsheet's cached products.

To check the production install assets and automatic version reload locally, start `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort` in one terminal and run `node scripts/check-admin-pwa.mjs` in another.

Google's deployment reference: https://developers.google.com/apps-script/guides/web
