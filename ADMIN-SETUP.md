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

The supplied version 6 deployment is now configured in `src/config.js` and `.env.example`. Its public catalog was verified against the new spreadsheet and the `Sheet1` tab. If your hosting service overrides `VITE_GOOGLE_APPS_SCRIPT_URL`, update that variable to the same new URL before rebuilding. The old database endpoint is no longer a default. Do not put the admin password in a `VITE_` environment variable.

## Sheet and image behaviour

The script defaults to the **first tab**, matching the supplied CSV without a tab ID. On an empty sheet, it adds the required headers. Existing product rows and custom columns are preserved; an unrecognised header layout produces an error instead of overwriting it. Keep the product tab first, and publish that tab to CSV. If using a named tab, set `PRODUCT_SHEET_NAME` and update the published CSV link to match it.

The layout is `Product_ID`, `Data(json)`, `Description`, `Image_URL1` through `Image_URL8`, and `Timestampup`. Use the portal to edit product details; there is no need to type JSON yourself.

Images upload into the supplied Drive folder. The script makes each uploaded image viewable by link and reports a sharing failure instead of returning an unusable image. Existing image URLs are retained; changing the folder does not move older files.

## Daily use

- **Quick update:** change a product's option prices, offer prices, stock and publishing status.
- **Add new product:** name and brand, phone defaults, automatic product ID, optional images and specifications. **Save & add another** opens a fresh form.
- **Filters:** active, draft, archived, low stock, sold out, unknown stock, missing price and updated today. Recent updates appear first; use pagination for larger inventories.
- **Bulk status:** select products on a page, choose a status, and apply it. Restore an archived product by setting it to **Active**.
- **Stock:** blank means unknown; `0` means sold out. If any option's stock is unknown, the total stays unknown.
- **Draft recovery:** unfinished new products can be kept in the current browser. Editing an existing product requires saving before leaving.
- **Export view:** downloads the currently filtered inventory as CSV. This is a summary export, not a full database backup.

The admin reloads inventory every minute while visible and pauses automatic refresh during editing. Manual **Refresh inventory** reloads the authenticated sheet, including drafts and archived products. Stale edits are rejected: close the editor, refresh, and reopen the product.

The storefront also refreshes while open. Once the new API is connected, it reads directly from the sheet, with the published CSV as fallback. Google's published CSV can lag behind sheet edits. Static SEO pages need a website rebuild; the optional `setupSeoRefresh` function supports a private hosting build hook.

## Local verification

```sh
node --test tests/admin-backend.test.js tests/seo-refresh.test.js
npm run test:laaba
npm run build
```

Browser tests use a fake deployment and mocked products; they never write to your Google Sheet or Drive. Live uploads and Google deployment permissions must be checked after deploying the script. A genuinely empty new sheet is supported and will not reuse the old spreadsheet's cached products.

Google's deployment reference: https://developers.google.com/apps-script/guides/web
