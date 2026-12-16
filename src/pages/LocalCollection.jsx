import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { breadcrumbSchema, collectionSchema, faqSchema, storeSchema } from "../lib/seo";
import { matchesLocalCollection } from "../data/localSeo";
import { guides } from "../data/buyingGuides";
import { CONFIG } from "../config";
import ProductCard from "../components/ProductCard";
import CatalogNotice from "../components/CatalogNotice";
import { ProductSkeletons } from "../components/ProductGrid";
import { GuideCards } from "./BuyingGuides";

export default function LocalCollection({ collection }) {
  const { products, loading } = useCatalog();
  const items = products.filter(product => matchesLocalCollection(product, collection.slug));
  useDocumentMeta(`${collection.title} | Laaba Phones`, collection.description, {
    canonical: `/${collection.slug}`, structuredData: [storeSchema(CONFIG.stores[0]),
      collectionSchema(collection.title, `/${collection.slug}`, items), faqSchema(collection.faqs),
      breadcrumbSchema([{ name: "Home", path: "/" }, { name: collection.title, path: `/${collection.slug}` }]),
    ],
  });
  return <main className="local-collection editorial-index shell">
    <nav aria-label="Breadcrumb"><Link to="/">Home</Link><span> / {collection.title}</span></nav>
    <h1>{collection.title}</h1>
    <p className="editorial-intro">{collection.answer}</p>
    <div className="local-actions">
      <a className="lp-button dark" href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(`Hi Laaba Phones! I am interested in ${collection.title}. Could you confirm the available models, storage, condition and prices?`)}`}>Ask about availability <ArrowUpRight size={17} /></a>
      <Link className="lp-text-link" to="/stores/gampaha">Visit Laaba Phones in Gampaha <ArrowUpRight size={17} /></Link>
    </div>
    <section className="local-products" aria-labelledby="local-products-title">
      <h2 id="local-products-title">Explore the listings</h2><CatalogNotice />
      <p>Confirm the final price, condition and stock with our team before travelling.</p>
      {loading && !items.length ? <ProductSkeletons count={4} /> : items.length ? <div className="lp-product-grid">{items.map(product => <ProductCard key={product.Product_ID} product={product} />)}</div> : <p>No matching phones are listed right now. Contact Laaba Phones to ask about your preferred model.</p>}
    </section>
    <div className="local-advice">{collection.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}</div>
    <section className="lp-faq"><h2>Your questions, answered</h2>{collection.faqs.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</section>
    <section className="related-guides"><div className="lp-section-heading"><h2>Before you choose</h2><Link to="/blog" className="lp-text-link">All buying guides <ArrowUpRight size={17} /></Link></div>
      <GuideCards items={collection.guideSlugs.map(slug => guides.find(guide => guide.slug === slug)).filter(Boolean)} />
    </section>
  </main>;
}
