import { conditionGroup } from "./condition.js";
import { CONFIG } from "../config.js";

export const SITE_URL = CONFIG.siteUrl.replace(/\/$/, "");
export const DEFAULT_SOCIAL_IMAGE = `${SITE_URL}/laaba-logo.png`;

const CATEGORY_ROUTES = {
  Mobile: "/phones",
  Tablets: "/tablets",
  Laptops: "/laptops",
  Wearables: "/smart-watches",
  Accessories: "/accessories",
};

export function categoryPath(category) {
  return (
    CATEGORY_ROUTES[category] ||
    `/shop?category=${encodeURIComponent(category)}`
  );
}

export function categoryFromPath(pathname) {
  const match = Object.entries(CATEGORY_ROUTES).find(
    ([, path]) => path === pathname,
  );
  return match?.[0] || "";
}

export function absoluteUrl(value, fallback = DEFAULT_SOCIAL_IMAGE) {
  if (!value || String(value).startsWith("data:")) return fallback;
  try {
    return new URL(value, `${SITE_URL}/`).href;
  } catch {
    return fallback;
  }
}

export function canonicalUrl(path = "/") {
  const normalized =
    path === "/" ? "/" : `/${String(path).replace(/^\/+|\/+$/g, "")}`;
  return `${SITE_URL}${normalized}`;
}

export function breadcrumbSchema(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalUrl(item.path),
    })),
  };
}

export function storeSchema(store) {
  return {
    "@context": "https://schema.org",
    "@type": "ElectronicsStore",
    "@id": `${canonicalUrl(`/stores/${store.slug}`)}#store`,
    name: store.name,
    url: canonicalUrl(`/stores/${store.slug}`),
    image: DEFAULT_SOCIAL_IMAGE,
    logo: DEFAULT_SOCIAL_IMAGE,
    telephone: CONFIG.phoneInternational,
    ...(CONFIG.email ? { email: CONFIG.email } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: store.streetAddress,
      addressLocality: store.town,
      ...(store.postalCode ? { postalCode: store.postalCode } : {}),
      addressRegion: "Western Province",
      addressCountry: "LK",
    },
    ...(Number.isFinite(store.latitude) && Number.isFinite(store.longitude)
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: store.latitude,
            longitude: store.longitude,
          },
        }
      : {}),
    hasMap: CONFIG.reviewsUrl,
    areaServed: [store.town, "Gampaha District", "Sri Lanka"],
    currenciesAccepted: "LKR",
    parentOrganization: { "@id": `${SITE_URL}/#organization` },
    sameAs: ["https://www.facebook.com/labaphone", CONFIG.reviewsUrl],
  };
}

export function websiteSchemas() {
  return [
    { "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: CONFIG.siteName,
      url: SITE_URL, logo: DEFAULT_SOCIAL_IMAGE, telephone: CONFIG.phoneInternational,
      sameAs: ["https://www.facebook.com/labaphone", CONFIG.reviewsUrl] },
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE_URL}/#website`, name: CONFIG.siteName,
      url: `${SITE_URL}/`, inLanguage: "en-LK", publisher: { "@id": `${SITE_URL}/#organization` } },
  ];
}

export function faqSchema(questions) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(([name, text]) => ({
    "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text },
  })) };
}

export function collectionSchema(title, path, products) {
  return { "@context": "https://schema.org", "@type": "CollectionPage", "@id": `${canonicalUrl(path)}#collection`,
    name: title, url: canonicalUrl(path), isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: { "@type": "ItemList", numberOfItems: products.length, itemListElement: products.map((product, index) => ({
      "@type": "ListItem", position: index + 1, name: product.Product_Name,
      url: canonicalUrl(`/product/${encodeURIComponent(product.Product_ID)}`),
    })) },
  };
}

export function productSchema(product, pricing, soldOut = false) {
  if (!product) return null;
  const url = canonicalUrl(
    `/product/${encodeURIComponent(product.Product_ID)}`,
  );
  const images = (
    product.images?.length ? product.images : [product.Image_URL1]
  )
    .filter(Boolean)
    .map((image) => absoluteUrl(image));
  const description = String(
    product.Description ||
      `${product.Product_Name} available from Laaba Phones in Gampaha.`,
  ).trim();
  const schema = {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: product.Product_Name,
    url,
    description,
    image: [...new Set(images)],
    category: product.category || product.Product_Type,
    ...(product.Brand
      ? { brand: { "@type": "Brand", name: product.Brand } }
      : {}),
    ...(product.SKU ? { sku: product.SKU } : {}),
    ...(product.Model_Number ? { mpn: product.Model_Number } : {}),
  };
  if (pricing?.current > 0) {
    schema.offers = {
      "@type": "Offer",
      url,
      priceCurrency: "LKR",
      price: Number(pricing.current).toFixed(2),
      ...(soldOut
        ? { availability: "https://schema.org/OutOfStock" }
        : product.Stock_Qty > 0
          ? { availability: "https://schema.org/InStock" }
          : {}),
      ...(conditionGroup(product.Condition) !== "unspecified"
        ? {
            itemCondition: `https://schema.org/${/refurb/i.test(product.Condition) ? "RefurbishedCondition" : conditionGroup(product.Condition) === "preowned" ? "UsedCondition" : "NewCondition"}`,
          }
        : {}),
      seller: { "@type": "Organization", name: CONFIG.siteName, url: SITE_URL },
    };
  }
  return schema;
}

export function productMetaTitle(product, products = []) {
  if (product._seoTitle) return product._seoTitle;
  const duplicate = products.some(other => other.Product_ID !== product.Product_ID && other.Product_Name === product.Product_Name);
  const label = duplicate ? `${product.Product_Name} (${product.Condition || "Listing"}, ref ${product.Product_ID.slice(-6)})` : product.Product_Name;
  return `${label} in Gampaha | Laaba Phones`;
}

export function initialVariantIndex(product) {
  const index = product?.variants?.findIndex(item => item.stockQty === null || item.stockQty > 0) ?? -1;
  return index >= 0 ? index : 0;
}
