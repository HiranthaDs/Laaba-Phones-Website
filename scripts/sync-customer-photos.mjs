// Refresh the published album and its image fallbacks with npm run sync:customer-photos.
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { customerAlbum, customerEmbed } from "../src/lib/customerPost.js";

const output = new URL("../public/assets/happy-customers/", import.meta.url);
const manifest = new URL("../src/data/customer-photos.json", import.meta.url);
const albumSet = new URL(customerAlbum).searchParams.get("set");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const album = await browser.newPage();
  await album.goto(customerAlbum, { waitUntil: "domcontentloaded" });
  const links = album.locator(`a[href*="fbid="][href*="${albumSet}"]`);
  await links.first().waitFor();
  const close = album.getByRole("button", { name: "Close", exact: true });
  if (await close.isVisible()) await close.click();
  const ids = new Set();
  let idle = 0;
  while (idle < 4) {
    const before = ids.size;
    const urls = await links.evaluateAll(nodes => nodes.map(node => node.href));
    for (const href of urls) {
      const id = new URL(href).searchParams.get("fbid");
      if (/^\d+$/.test(id)) ids.add(id);
    }
    idle = ids.size === before ? idle + 1 : 0;
    await links.last().scrollIntoViewIfNeeded();
    await album.mouse.wheel(0, 1800);
    await album.waitForTimeout(1000);
  }
  console.log(`Found ${ids.size} public photos in the album.`);
  const embed = await (await fetch(customerEmbed)).text();
  const previews = [...embed.matchAll(/<img\b[^>]*?\sdata-src="/gi)].length;
  const extra = embed.match(/>\+(\d+)<\/div>/);
  // The last preview is the tile with the +N overlay and is included in N.
  const total = extra ? previews - 1 + Number(extra[1]) : previews;
  if (!total || ids.size !== total) {
    throw new Error(`Album lists ${ids.size} photos, embed count is ${total}. Keeping the existing manifest.`);
  }
  await mkdir(output, { recursive: true });
  const photos = [...ids].map(id => ({ id, src: "" }));
  const pending = photos.values();
  await Promise.all(Array.from({ length: 3 }, async () => {
    const page = await browser.newPage();
    for (const photo of pending) {
      const link = new URL("https://www.facebook.com/photo/");
      link.search = new URLSearchParams({ fbid: photo.id, set: albumSet });
      await page.goto(link.href, { waitUntil: "domcontentloaded" });
      const image = page.locator('img[data-visualcompletion="media-vc-image"][src*=".fbcdn.net/"]').first();
      await image.waitFor();
      photo.src = await image.getAttribute("src");
      const response = await fetch(photo.src);
      if (!response.ok) throw new Error(`Photo ${photo.id} returned ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const webp = await page.evaluate(async data => {
        const img = new Image();
        img.src = "data:image/jpeg;base64," + data;
        await img.decode();
        const scale = Math.min(1, 800 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/webp", 0.82).split(",")[1];
      }, bytes.toString("base64"));
      await writeFile(new URL(photo.id + ".webp", output), Buffer.from(webp, "base64"));
    }
  }));
  await writeFile(manifest, JSON.stringify(photos, null, 2) + "\n");
  console.log(`Saved ${photos.length} photos and updated the gallery manifest.`);
} finally {
  await browser.close();
}
