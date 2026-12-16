import { ArrowUpRight, Phone, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { CONFIG } from "../config";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { storeSchema, breadcrumbSchema } from "../lib/seo";
export default function About() {
  useDocumentMeta(
    "Visit Laaba Phones | Gampaha",
    "Visit Laaba Phones in Gampaha for pre-owned phones and personal advice. Call 077 901 9714.",
    { canonical: "/stores/gampaha", structuredData: [storeSchema(CONFIG.stores[0]), breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Laaba Phones Gampaha", path: "/stores/gampaha" }])] },
  );
  return (
    <main className="lp-about shell">
      <span className="lp-kicker">YOUR LOCAL PHONE PEOPLE</span>
      <h1>
        A better upgrade.
        <br />A real conversation.
      </h1>
      <p className="lp-about-lead">
        We're Laaba Phones, Gampaha. We help you find a pre-owned device that
        fits your everyday life and your budget. Compare your options online,
        then talk with us about the details that matter.
      </p>
      <div className="lp-about-grid">
        <div>
          <img
            className="lp-about-logo"
            src="/laaba-logo.png"
            alt="Laaba Phones Gampaha"
          />
          <h2>Come say hello.</h2>
          <p>
            <MapPin size={18} /> {CONFIG.locations[0]}
          </p>
          <a className="lp-text-link" href="tel:0779019714">
            <Phone size={18} /> 077 901 9714
          </a>
          <p>
            Closing time: 8:30 PM. Call ahead for today's opening hours and
            device availability.
          </p>
          <a
            className="lp-button dark"
            href={CONFIG.reviewsUrl}
            target="_blank"
            rel="noreferrer"
          >
            Get directions <ArrowUpRight size={18} />
          </a>
          <a
            className="lp-button outline"
            href={`https://wa.me/${CONFIG.whatsapp}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp us <ArrowUpRight size={18} />
          </a>
        </div>
        <iframe
          title="Laaba Phones Gampaha location"
          src={CONFIG.stores[0].embed}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <div className="lp-about-bottom">
        <h2>Find a phone worth making yours.</h2>
        <Link className="lp-button dark" to="/phones?condition=preowned">
          Explore pre-owned phones <ArrowUpRight size={18} />
        </Link>
      </div>
    </main>
  );
}
