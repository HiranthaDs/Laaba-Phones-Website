import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowRight,
  BatteryCharging,
  ScanLine,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { useCatalog } from "../context/CatalogContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import HeroSlideshow from "../components/HeroSlideshow";
import LocationSection from "../components/LocationSection";
import BrandLogo from "../components/BrandLogo";
import ProductCard from "../components/ProductCard";
import SmartImage from "../components/SmartImage";
import CatalogNotice from "../components/CatalogNotice";
import GoogleReviews from "../components/GoogleReviews";
import { conditionGroup } from "../lib/condition";
import { CONFIG } from "../config";
import { storeSchema } from "../lib/seo";
const isUsed = (p) => conditionGroup(p.Condition) === "preowned";
export default function Home() {
  const { products, loading } = useCatalog();
  const [tab, setTab] = useState("All phones");
  useDocumentMeta(
    "Laaba Phones | New & pre-owned phones in Gampaha",
    "Find your next new or pre-owned phone at Laaba Phones, Gampaha. Compare devices, explore customer reviews and talk to our team.",
    { canonical: "/", structuredData: [storeSchema(CONFIG.stores[0])] },
  );
  const phones = useMemo(
    () => products.filter((p) => p.category === "Mobile"),
    [products],
  );
  const accessory =
    products.find(
      (p) =>
        p.category === "Accessories" &&
        p.Image_URL1 &&
        /ear|head|audio/i.test(p.Product_Name),
    ) || products.find((p) => p.category === "Accessories" && p.Image_URL1);
  const selection = phones
    .filter((p) =>
      tab === "All phones"
        ? true
        : tab === "Pre-owned"
          ? isUsed(p)
          : tab === "Brand new"
            ? conditionGroup(p.Condition) === "new"
            : p.Brand?.toLowerCase() === tab.toLowerCase(),
    )
    .slice(0, 4);
  return (
    <main className="lp-home">
      <HeroSlideshow />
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
        <div>
          {[
            [75000, "75,000"],
            [125000, "125,000"],
            [200000, "200,000"],
          ].map(([value, label]) => (
            <Link
              key={value}
              to={`/phones?condition=preowned&max=${value}&sort=price-low`}
            >
              <small>PRE-OWNED UNDER</small>
              <strong>LKR {label}</strong>
              <ArrowUpRight size={19} />
            </Link>
          ))}
        </div>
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
        <div className="lp-product-grid">
          {selection.map((p) => (
            <ProductCard product={p} key={p.Product_ID} />
          ))}
        </div>
        {!selection.length && (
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
          <img
            src="/assets/seo/iphone-model-comparison-800.webp"
            alt="Compare iPhone designs"
            loading="lazy"
          />
        </Link>
      </section>
      <section className="lp-why" id="why-laaba">
        <div className="shell">
          <div className="lp-section-heading">
            <div>
              <span className="lp-kicker">
                PRE-OWNED. FULL OF POSSIBILITIES.
              </span>
              <h2>
                A good upgrade starts
                <br />
                with the right questions.
              </h2>
            </div>
            <p>
              Choose with confidence. Get to know the exact device before you
              make it yours.
            </p>
          </div>
          <div className="lp-trust-grid">
            {[
              [
                ScanLine,
                "01",
                "Look a little closer.",
                "Ask for close-up photos of the exact device, its screen and body condition.",
              ],
              [
                BatteryCharging,
                "02",
                "Know what’s inside.",
                "Check battery health, storage, repair history and essential features with our team.",
              ],
              [
                ShieldCheck,
                "03",
                "Get the full picture.",
                "Confirm the warranty, included accessories and final price before you buy.",
              ],
            ].map(([Icon, n, title, body]) => (
              <article key={n}>
                <div>
                  <Icon size={30} />
                  <span>{n}</span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
          <a
            href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Hi Laaba Phones! I am looking for a pre-owned phone. Can you help me compare condition, battery health and warranty?")}`}
            className="lp-text-link"
          >
            Let's talk through your next upgrade <ArrowUpRight size={18} />
          </a>
        </div>
      </section>
      <LocationSection />
      <section
        className="lp-collections lp-accessories-after-map shell"
        aria-label="Accessories for your phone"
      >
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
      </section>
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
          <Link className="lp-button dark" to="/about">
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
        {[
          [
            "Can I see the exact phone before buying?",
            "Message us with the model you like and ask for photos, condition details and availability. You can also visit our Gampaha store to take a closer look.",
          ],
          [
            "How do I check battery health and condition?",
            "Ask our team for the battery health, repair history and condition of the specific device. These vary between pre-owned phones, even when the model is the same.",
          ],
          [
            "What warranty comes with a pre-owned phone?",
            "Warranty varies by device. Check the product listing and confirm the duration and coverage with our team before paying.",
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
    </main>
  );
}
