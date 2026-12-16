import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import HeroSlideshow from "../components/HeroSlideshow";
import LocationSection from "../components/LocationSection";
import BrandLogo from "../components/BrandLogo";
import ProductCard from "../components/ProductCard";
import { ProductSkeletons } from "../components/ProductGrid";
import SmartImage from "../components/SmartImage";
import CatalogNotice from "../components/CatalogNotice";
import GoogleReviews from "../components/GoogleReviews";
import HappyCustomers from "../components/HappyCustomers";
import MoreThanPhones from "../components/MoreThanPhones";
import HomeRail from "../components/HomeRail";
import { getPricing } from "../lib/catalog";
import { conditionGroup } from "../lib/condition";
import { CONFIG } from "../config";
import { faqSchema, storeSchema, websiteSchemas } from "../lib/seo";
import { homeTitle, homeDescription, localCollections, localQuestions } from "../data/localSeo";
import { guides } from "../data/buyingGuides";
import { GuideCards } from "./BuyingGuides";
const isUsed = (p) => conditionGroup(p.Condition) === "preowned";
const desktopQuery = "(min-width: 1024px)";

function HomeProducts({ items, label, desktop }) {
  const cards = items.slice(0, desktop ? 20 : 6).map(product =>
    <ProductCard key={product.Product_ID} product={product} />
  );
  if (!desktop) return <div className="lp-product-grid" role="region" aria-label={label}>{cards}</div>;

  return (
    <div className="lp-product-rows" role="region" aria-label={label}>
      {[cards.slice(0, 10), cards.slice(10)].map((row, index) => row.length > 0 && (
        <HomeRail key={index} label={`${label} row ${index + 1}`} className="lp-product-grid" autoPlay={false}>
          {row}
        </HomeRail>
      ))}
    </div>
  );
}

export default function Home() {
  const { products, loading } = useCatalog();
  const [tab, setTab] = useState("All phones");
  const [desktop, setDesktop] = useState(() => matchMedia(desktopQuery).matches);
  useEffect(() => {
    const media = matchMedia(desktopQuery);
    const update = () => setDesktop(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);
  useDocumentMeta(
    homeTitle,
    homeDescription,
    { canonical: "/", structuredData: [...websiteSchemas(), storeSchema(CONFIG.stores[0]), faqSchema(localQuestions)] },
  );
  const phones = useMemo(
    () => products.filter((p) => p.category === "Mobile"),
    [products],
  );
  const accessories = useMemo(
    () => products.filter((p) => p.category === "Accessories"),
    [products],
  );
  const accessory = accessories.find((p) => p.Image_URL1 && /ear|head|audio/i.test(p.Product_Name))
    || accessories.find((p) => p.Image_URL1);
  const budgetPhones = useMemo(() => phones.filter((p) => isUsed(p) && p.Image_URL1)
    .map((product) => ({ product, price: getPricing(product).current }))
    .filter(({ price }) => price > 0)
    .sort((a, b) => b.price - a.price), [phones]);
  const selection = phones
    .filter((p) =>
      tab === "All phones"
        ? true
        : tab === "Pre-owned"
          ? isUsed(p)
          : tab === "Brand new"
            ? conditionGroup(p.Condition) === "new"
            : p.Brand?.toLowerCase() === tab.toLowerCase(),
    );
  return (
    <main className="lp-home">
      <HeroSlideshow />
      <section className="home-local-intro shell">
        <h1>Laaba Phones, Gampaha.</h1>
        <p>Find your next iPhone, Google Pixel or everyday upgrade. Compare new and pre-owned phones, then visit our Gampaha team.</p>
        <div>{localCollections.map(collection => <Link className="lp-text-link" key={collection.slug} to={`/${collection.slug}`}>{collection.title} <ArrowUpRight size={16} /></Link>)}</div>
      </section>
      <section className="lp-brand-strip shell" aria-label="Browse brands">
        <span>
          YOUR FAVOURITES.
          <br />
          <b>YOUR NEXT UPGRADE.</b>
        </span>
        {["Apple", "Google", "Samsung"].map((b) => (
          <Link key={b} to={`/phones?brand=${b}`}>
            <BrandLogo brand={b} />
            <ArrowUpRight size={15} />
          </Link>
        ))}
      </section>
      <CatalogNotice />
      <section
        className="lp-budget shell"
        aria-label="Shop pre-owned by budget"
      >
        <div>
          <span className="lp-kicker">A LITTLE LESS TO SPEND</span>
          <h2>Find your fit.</h2>
        </div>
        <HomeRail label="budget cards" className="lp-budget-track">
          {[
            [75000, "75,000"],
            [125000, "125,000"],
            [200000, "200,000"],
          ].map(([value, label]) => {
            const phone = budgetPhones.find(({ price }) => price <= value)?.product;
            return (
              <Link
                key={value}
                to={`/phones?condition=preowned&max=${value}&sort=price-low`}
              >
                {phone && <SmartImage src={phone.Image_URL1} alternatives={phone.images} imageWidth={160} alt="" />}
                <small>PRE-OWNED UNDER</small>
                <strong>LKR {label}</strong>
                <ArrowUpRight size={19} />
              </Link>
            );
          })}
        </HomeRail>
      </section>
      <section className="lp-picks shell" id="collection">
        <div className="lp-section-heading">
          <div>
            <span className="lp-kicker">FIND YOUR EVERYDAY PLUS ONE</span>
            <h2>Meet your next phone.</h2>
          </div>
          <Link className="lp-text-link" to="/phones">
            Explore all phones <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="lp-tabs" role="group" aria-label="Phone collections">
          {[
            "All phones",
            "Brand new",
            "Pre-owned",
            "Apple",
            "Samsung",
            "Google",
          ].map((t) => (
            <button
              key={t}
              className={t === tab ? "active" : ""}
              aria-pressed={t === tab}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        {loading && !products.length ? (
          <ProductSkeletons count={desktop ? 4 : 6} className="lp-product-grid" />
        ) : (
          <HomeProducts key={tab} label="phones" items={selection} desktop={desktop} />
        )}
        {!selection.length && !loading && (
          <div className="lp-empty">
            <h3>
              {loading
                ? "Finding your next upgrade…"
                : "More possibilities are a conversation away."}
            </h3>
            <p>
              {loading
                ? "Loading the latest collection."
                : "No matching phones are listed right now. Ask our team about upcoming stock."}
            </p>
            <a
              href={`https://wa.me/${CONFIG.whatsapp}`}
              className="lp-text-link"
            >
              Ask about availability <ArrowUpRight size={17} />
            </a>
          </div>
        )}
      </section>
      <section className="lp-collections shell">
        <Link to="/phones?brand=Apple" className="lp-collection apple">
          <span className="lp-kicker">THE ONE YOU'VE HAD YOUR EYE ON</span>
          <h2>
            Big iPhone energy.
            <br />
            Smarter spending.
          </h2>
          <span className="lp-text-link">
            Find your iPhone <ArrowUpRight size={18} />
          </span>
        </Link>
        <Link to="/accessories" className="lp-collection accessories">
          <span className="lp-kicker">THE LITTLE EXTRAS</span>
          <h2>
            Make it
            <br />
            all yours.
          </h2>
          <span className="lp-text-link">
            Explore accessories <ArrowUpRight size={18} />
          </span>
          <SmartImage
            src={accessory?.Image_URL1}
            alternatives={accessory?.images}
            imageWidth={500}
            alt={accessory?.Product_Name || "Explore accessories"}
          />
        </Link>
        {(loading || accessories.length > 0) && (
          <div className="lp-accessory-picks" role="region" aria-label="Featured accessories">
            <div className="lp-section-heading">
              <h2>Accessories</h2>
              <Link className="lp-text-link" to="/accessories">Explore all accessories <ArrowUpRight size={18} /></Link>
            </div>
            {loading && !products.length ? (
              <ProductSkeletons count={desktop ? 4 : 6} className="lp-product-grid" />
            ) : (
              <HomeProducts label="accessories" items={accessories} desktop={desktop} />
            )}
          </div>
        )}
      </section>
      <MoreThanPhones />
      <LocationSection />
      <GoogleReviews />
      <section className="lp-visit shell">
        <div>
          <span className="lp-kicker">ONLINE FINDS. REAL PEOPLE.</span>
          <h2>
            A little advice.
            <br />A better decision.
          </h2>
          <p>
            Visit us in Gampaha. Take a closer look, ask every question, and
            find the phone that feels right.
          </p>
          <Link className="lp-button dark" to="/stores/gampaha">
            Come say hello <ArrowUpRight size={18} />
          </Link>
        </div>
        <div className="lp-visit-card">
          <img
            src="/laaba-logo.png"
            alt="Laaba Phones Gampaha"
            loading="lazy"
          />
          <span>YOUR LOCAL PHONE PEOPLE</span>
          <h3>
            Gampaha,
            <br />
            we're here for you.
          </h3>
          <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
            Find our store <ArrowUpRight size={19} />
          </a>
        </div>
      </section>
      <section className="lp-faq shell">
        <span className="lp-kicker">BEFORE YOUR NEXT UPGRADE</span>
        <h2>A few good questions.</h2>
        <article className="lp-warranty">
          <span className="lp-warranty-icon"><ShieldCheck size={30} aria-hidden="true" /></span>
          <div>
            <h3>What warranty comes with my phone?</h3>
            <p>We offer a 5-year software warranty and a 6-month phone-to-phone warranty. <Link to="/why-laaba#warranty">Read about both warranties</Link> and ask us which terms apply to your device.</p>
            <a className="lp-text-link" href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Hi Laaba Phones! Could you confirm the warranty period and what it covers for the phone I'm considering?")}`}>
              Ask about warranty <ArrowUpRight size={16} />
            </a>
          </div>
        </article>
        {[
          ...localQuestions,
          [
            "Can I see the exact phone before buying?",
            "Message us with the model you like and ask for photos, condition details and availability. You can also visit our Gampaha store to take a closer look.",
          ],
          [
            "How do I check battery health and condition?",
            "Ask our team for the battery health, repair history and condition of the specific device. These vary between pre-owned phones, even when the model is the same.",
          ],
          [
            "How do I place an order?",
            "Choose your device and options, add it to your bag, and send the selection on WhatsApp. Our team will confirm stock, the final price, and collection or delivery options.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>
              {q}
              <ChevronRight size={19} />
            </summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
      <HappyCustomers />
      <section className="why-blog shell">
        <div className="lp-section-heading"><h2>Phone buying guides</h2><Link to="/blog" className="lp-text-link">All buying guides <ArrowUpRight size={17} /></Link></div>
        <GuideCards items={guides.slice(0, 3)} />
      </section>
    </main>
  );
}
