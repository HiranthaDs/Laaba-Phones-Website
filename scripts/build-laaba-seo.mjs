import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { loadEnv } from "vite";
import { CONFIG } from "../src/config.js";
import { loadBuildCatalog, saveBuildCatalog, brandSlug } from "./catalog-build-data.mjs";
import { formatPrice, getPricing } from "../src/lib/catalog.js";
import { articleSchema, blogDescription, blogTitle, guides, warranties, whyDescription, whyTitle } from "../src/data/buyingGuides.js";
import { homeTitle, homeDescription, localCollections, localQuestions, matchesLocalCollection } from "../src/data/localSeo.js";
import photos from "../src/data/customer-photos.json" with { type: "json" };
import { customerAlbum } from "../src/lib/customerPost.js";
import { canonicalBrand, getCatalogBrands } from "../src/lib/brands.js";
import { suppliedBrandNames } from "../src/lib/brandAssets.js";

const dist = resolve("dist");
const env = loadEnv("production", process.cwd(), "VITE_");
// Apply the same origin to shared schema helpers and generated metadata.
CONFIG.siteUrl = (process.env.VITE_SITE_URL || env.VITE_SITE_URL || "https://laabaphones.com").replace(/\/$/, "");
const origin = new URL(CONFIG.siteUrl);
if (origin.protocol !== "https:" || origin.pathname !== "/" || origin.search || origin.hash) throw new Error("VITE_SITE_URL must be a bare HTTPS origin.");
const site = CONFIG.siteUrl;
const { storeSchema, websiteSchemas, productSchema, productMetaTitle, initialVariantIndex, breadcrumbSchema, collectionSchema, faqSchema, categoryPath } = await import("../src/lib/seo.js");
const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const json = value => JSON.stringify(value).replaceAll("<", "\\u003c");
const template = await readFile(resolve(dist, "index.html"), "utf8");
// A failed live catalogue must fail publication rather than silently publish stale offers.
const catalog = await loadBuildCatalog();
await saveBuildCatalog(catalog);
catalog.products = catalog.products.map(product => ({ ...product, _seoTitle: productMetaTitle(product, catalog.products) }));
await writeFile(resolve(dist, "catalog-snapshot.json"), JSON.stringify({ products: catalog.products, fetchedAt: catalog.fetchedAt, spreadsheetId: CONFIG.spreadsheetId }));
const store = storeSchema(CONFIG.stores[0]);
const pages = [];
const link = (path, text) => `<a href="${escape(path)}">${escape(text)}</a>`;
const sections = items => items.map(([heading, body]) => `<section><h2>${escape(heading)}</h2><p>${escape(body)}</p></section>`).join("");
const faqs = questions => `<section><h2>Your questions, answered</h2>${questions.map(([q, a]) => `<details><summary>${escape(q)}</summary><p>${escape(a)}</p></details>`).join("")}</section>`;
const navigation = `<nav aria-label="Main navigation">${[["/", "Laaba Phones"], ["/phones", "Phones"], ["/accessories", "Accessories"], ["/iphones-gampaha", "iPhones in Gampaha"], ["/google-pixel-gampaha", "Google Pixel in Gampaha"], ["/why-laaba", "Why Laaba Phones"], ["/blog", "Buying guides"], ["/stores/gampaha", "Visit our Gampaha store"]].map(([path, name]) => link(path, name)).join(" ")}</nav>`;
const contact = `<footer><h2>Visit Laaba Phones in Gampaha</h2><p>${escape(CONFIG.locations[0])}</p>${link("tel:+94779019714", "Call 077 901 9714")} · ${link(`https://wa.me/${CONFIG.whatsapp}`, "WhatsApp Laaba Phones")} · ${link(CONFIG.reviewsUrl, "Get directions")}</footer>`;
const guideLinks = (items = guides) => `<div class="static-cards">${items.map(guide => `<article>${link(`/blog/${guide.slug}`, guide.title)}<p>${escape(guide.description)}</p></article>`).join("")}</div>`;
const productPath = product => `/product/${encodeURIComponent(product.Product_ID)}`;
const soldOut = product => product.Stock_Qty === 0 || /out[\s_-]*of[\s_-]*stock|sold[\s_-]*out/i.test(product.Status || "");
function productCards(products) {
  if (!products.length) return "<p>No matching phones are listed right now. Contact Laaba Phones to ask about your preferred model.</p>";
  return `<p>Confirm the final price, condition and stock with our team before travelling.</p><div class="static-cards">${products.map(product => {
    const price = getPricing(product).current;
    return `<article>${product.Image_URL1 ? `<img src="${escape(product.Image_URL1)}" alt="${escape(product.Product_Name)}" width="240" height="240" loading="lazy">` : ""}<h2>${link(productPath(product), product.Product_Name)}</h2><p>${escape(product.Condition || "Ask about condition")} · ${escape(price > 0 ? formatPrice(price) : "Ask for price")}${soldOut(product) ? " · Out of stock" : ""}</p></article>`;
  }).join("")}</div>`;
}

async function page({ path, title, description, heading = title, content = "", schemas = [], image = "/laaba-logo.png", type = "website", products = [], noindex = false, modified }) {
  const url = site + path;
  const socialImage = new URL(image, site).href;
  const robots = noindex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  const allSchemas = [...websiteSchemas(), ...schemas];
  const body = `<div id="root"><div class="static-storefront">${navigation}<main><h1>${escape(heading)}</h1><p>${escape(description)}</p>${content}</main>${contact}</div></div>\n`;
  const bootstrap = products.length ? `<script id="catalog-bootstrap" type="application/json">${json({ products, fetchedAt: catalog.fetchedAt, spreadsheetId: CONFIG.spreadsheetId })}</script>` : "";
  const html = template
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/<meta (?:name="(?:description|robots|googlebot|twitter:[^"]+)"|property="og:[^"]+")\s+content="[^"]*"\s*\/?\s*>/g, "")
    .replace(/<link rel="canonical"[^>]*>/g, "")
    .replace("</head>", `<link rel="stylesheet" href="/static-storefront.css"><link rel="canonical" href="${escape(url)}"><meta name="description" content="${escape(description)}"><meta name="robots" content="${robots}"><meta property="og:site_name" content="Laaba Phones"><meta property="og:locale" content="en_LK"><meta property="og:type" content="${type}"><meta property="og:url" content="${escape(url)}"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(description)}"><meta property="og:image" content="${escape(socialImage)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${escape(title)}"><meta name="twitter:description" content="${escape(description)}"><meta name="twitter:image" content="${escape(socialImage)}"><script id="page-structured-data" type="application/ld+json">${json(allSchemas)}</script></head>`)
    .replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<noscript>)/, body)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript>Browse our listings above, or contact Laaba Phones to confirm price and availability.</noscript>${bootstrap}`);
  if (!html.includes('class="static-storefront"')) throw new Error(`Initial HTML insertion failed for ${path}`);
  const file = path === "/" ? "index.html" : `${path.slice(1)}.html`;
  await mkdir(dirname(resolve(dist, file)), { recursive: true });
  await writeFile(resolve(dist, file), html);
  pages.push({ path, file, title, noindex, ...(modified ? { modified } : {}) });
}

await page({ path: "/", title: homeTitle, heading: "Laaba Phones, Gampaha.", description: homeDescription,
  schemas: [store, faqSchema(localQuestions)], products: catalog.products.filter(p => p.category === "Mobile").slice(0, 20).concat(catalog.products.filter(p => p.category === "Accessories").slice(0, 20)),
  content: `<h2>Meet your next phone</h2>${productCards(catalog.products.filter(p => p.category === "Mobile").slice(0, 20))}<h2>Accessories</h2>${productCards(catalog.products.filter(p => p.category === "Accessories").slice(0, 20))}<h2>More than just phones.</h2><p>Helpful advice, phone exchanges and support from your local Laaba Phones team in Gampaha.</p>${link("/why-laaba", "Why Laaba Phones")}${faqs(localQuestions)}<h2>Phone buying guides</h2>${guideLinks(guides.slice(0, 3))}`,
});

const categories = [["/shop", "Phones, Tech & Accessories", ""], ["/phones", "Mobile Phones", "Mobile"], ["/accessories", "Mobile Accessories", "Accessories"], ["/tablets", "Tablets & iPads", "Tablets"], ["/laptops", "Laptops", "Laptops"], ["/smart-watches", "Smart Watches", "Wearables"]];
for (const [path, name, category] of categories) {
  const products = catalog.products.filter(p => !category || p.category === category);
  await page({ path, title: `${name} in Gampaha | Laaba Phones`, heading: `${name} in Gampaha`,
    description: `Browse ${name.toLowerCase()} at Laaba Phones in Gampaha. Compare listed prices, condition and available options, then confirm stock with our team.`,
    schemas: [collectionSchema(name, path, products), breadcrumbSchema([{ name: "Home", path: "/" }, { name, path }])],
    content: productCards(products), products,
  });
}

for (const collection of localCollections) {
  const products = catalog.products.filter(product => matchesLocalCollection(product, collection.slug));
  await page({ path: `/${collection.slug}`, title: `${collection.title} | Laaba Phones`, heading: collection.title, description: collection.description,
    schemas: [store, collectionSchema(collection.title, `/${collection.slug}`, products), faqSchema(collection.faqs), breadcrumbSchema([{ name: "Home", path: "/" }, { name: collection.title, path: `/${collection.slug}` }])], products,
    content: `<p>${escape(collection.answer)}</p><h2>Explore the listings</h2>${productCards(products)}${sections(collection.sections)}${faqs(collection.faqs)}<h2>Before you choose</h2>${guideLinks(guides.filter(guide => collection.guideSlugs.includes(guide.slug)))}`,
  });
}

await page({ path: "/stores/gampaha", title: "Visit Laaba Phones | Gampaha", heading: "Laaba Phones Gampaha", description: "Visit Laaba Phones in Gampaha for new and pre-owned phones and personal advice. Call 077 901 9714.", schemas: [store], content: `<p>Compare your options online, then talk with us about the details that matter.</p><p>${escape(CONFIG.locations[0])}</p><p>Closing time: 8:30 PM. Call ahead for today's opening hours and device availability.</p>${link(CONFIG.reviewsUrl, "Get directions to Laaba Phones")}` });
await page({ path: "/why-laaba", title: whyTitle, heading: "Why Laaba Phones", description: whyDescription, schemas: [store], content: `<p>More than just phones.</p><section id="warranty">${sections(warranties.map(w => [w.title, w.text]))}</section>${link("/happy-customers", "See all customer photos")}<h2>From the Laaba Phones blog</h2>${guideLinks(guides.slice(0, 3))}` });
await page({ path: "/happy-customers", title: "Happy customers | Laaba Phones", heading: "Happy customers", description: "Browse customer photos from Laaba Phones in Gampaha.", content: `${link(customerAlbum, "View album on Facebook")}<div class="static-cards">${photos.map(({ id }, index) => `<a href="https://www.facebook.com/photo/?fbid=${id}"><img src="/assets/happy-customers/${id}.webp" alt="Happy customer at Laaba Phones in Gampaha, photo ${index + 1}" width="600" height="800" loading="lazy"></a>`).join("")}</div>` });
await page({ path: "/blog", title: blogTitle, heading: "Phone buying guides", description: blogDescription, schemas: [{ "@context": "https://schema.org", "@type": "Blog", name: blogTitle, description: blogDescription, url: `${site}/blog` }], content: guideLinks() });
for (const guide of guides) {
  const path = `/blog/${guide.slug}`;
  await page({ path, title: `${guide.title} | Laaba Phones`, heading: guide.title, description: guide.description,
    type: "article", image: `/assets/seo/${guide.image}-1600.webp`, modified: guide.dateModified,
    schemas: [articleSchema(guide, site), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Buying guides", path: "/blog" }, { name: guide.title, path }])],
    content: `<p>By ${link("/stores/gampaha", "Laaba Phones")}${guide.dateModified ? ` · Updated <time datetime="${guide.dateModified}">${guide.dateModified}</time>` : ""}</p><img src="/assets/seo/${guide.image}-800.webp" alt="${escape(guide.alt)}" width="800" height="450">${sections(guide.sections)}${guide.sources ? `<aside><h2>Manufacturer guidance</h2>${guide.sources.map(source => link(source.url, source.title)).join(" ")}</aside>` : ""}<p>${link(guide.to, guide.action)}</p>${link("/blog", "All buying guides")}`,
  });
}

for (const product of catalog.products) {
  const path = productPath(product);
  const description = String(product.Description || `Shop ${product.Product_Name} from Laaba Phones in Gampaha. Check price, options and current availability.`).slice(0, 155);
  const variant = product.variants?.[initialVariantIndex(product)];
  const pricing = getPricing(product, variant);
  const details = [["Condition", product.Condition], ["Warranty", product.Warranty], ["Battery health", product.Battery_Health]].filter(([, value]) => value);
  await page({ path, title: productMetaTitle(product), heading: product.Product_Name, description,
    image: product.Image_URL1 || "/laaba-logo.png", products: [product],
    schemas: [productSchema(product, pricing, soldOut(product) || variant?.stockQty === 0), breadcrumbSchema([{ name: "Home", path: "/" }, { name: product.category || "Shop", path: categoryPath(product.category) }, { name: product.Product_Name, path }])],
    content: `${product.Image_URL1 ? `<img src="${escape(product.Image_URL1)}" alt="${escape(product.Product_Name)}" width="400" height="400">` : ""}<p>${escape(pricing.current > 0 ? formatPrice(pricing.current) : "Ask for price")}${soldOut(product) ? " · Out of stock" : ""}</p><dl>${details.map(([label, value]) => `<dt>${escape(label)}</dt><dd>${escape(value)}</dd>`).join("")}</dl><p>${escape(product.Description)}</p><p>Confirm the final price, exact variant, condition and availability with Laaba Phones before ordering.</p>${link(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(`Hi Laaba Phones! Please confirm the price and availability of ${product.Product_Name}: ${site + path}`)}`, "Enquire about this product")}${link(categoryPath(product.category), "Browse more products")}`,
  });
}

const brands = getCatalogBrands([...catalog.products.map(p => p.Brand), ...suppliedBrandNames]);
await page({ path: "/brands", title: "Shop phone and accessory brands | Laaba Phones", heading: "Explore brands", description: "Browse phone and accessory brands at Laaba Phones in Gampaha.", content: `<ul>${brands.map(brand => `<li>${link(`/brands/${brandSlug(brand)}`, brand)}</li>`).join("")}</ul>` });
for (const brand of brands) {
  const path = `/brands/${brandSlug(brand)}`;
  const products = catalog.products.filter(p => canonicalBrand(p.Brand) === brand);
  await page({ path, title: `Shop ${brand} in Gampaha | Laaba Phones`, heading: `${brand} in Gampaha`, description: `Shop ${brand} products at Laaba Phones in Gampaha. Browse current prices and availability.`, schemas: [collectionSchema(brand, path, products)], content: productCards(products), products, noindex: !products.length });
}

await page({ path: "/cart", title: "Your bag | Laaba Phones", description: "Review your selection and confirm your order with Laaba Phones.", noindex: true });
await page({ path: "/404", title: "Page not found | Laaba Phones", heading: "Let's get you back on track.", description: "We couldn't find the page you're looking for. Browse phones or contact Laaba Phones in Gampaha.", noindex: true, content: link("/phones", "Explore phones") });
const indexable = pages.filter(page => !page.noindex);
await writeFile(resolve(dist, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexable.map(page => `<url><loc>${escape(site + page.path)}</loc>${page.modified ? `<lastmod>${page.modified}</lastmod>` : ""}</url>`).join("")}</urlset>`);
await writeFile(resolve(dist, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${site}/sitemap.xml\n`);
await writeFile(resolve(dist, "seo-manifest.json"), JSON.stringify({ site, catalogSource: catalog.source, fetchedAt: catalog.fetchedAt, products: catalog.products.length, pages }, null, 2));
console.log(`Laaba Phones SEO: ${indexable.length} crawlable pages, ${catalog.products.length} products, ${guides.length} guides; ${catalog.source}.`);
