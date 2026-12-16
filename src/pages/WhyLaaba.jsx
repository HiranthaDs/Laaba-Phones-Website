import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import HappyCustomers from "../components/HappyCustomers";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import { CONFIG } from "../config";
import { storeSchema } from "../lib/seo";
import { guides, warranties, whyTitle, whyDescription } from "../data/buyingGuides";
import { GuideCards } from "./BuyingGuides";

export default function WhyLaaba() {
  useDocumentMeta(whyTitle, whyDescription, { canonical: "/why-laaba", structuredData: [storeSchema(CONFIG.stores[0])] });
  return <main className="why-page">
    <header className="why-intro shell">
      <div><h1>Why Laaba Phones</h1><p className="why-signature">More than just phones</p>
        <p>Visit Laaba Phones in Gampaha to compare the exact handsets you are considering. Bring your current phone, try your shortlist in person and talk through the support that comes with your purchase.</p>
        <a className="lp-text-link" href="#warranty">Explore our warranties <ArrowUpRight size={17} /></a>
      </div>
      <img src="/assets/seo/pre-owned-phone-inspection-800.webp" width="800" height="450" alt="A phone being examined together at a shop counter" />
    </header>
    <section className="why-warranty" id="warranty"><div className="shell">
      <h2>Our phone warranties</h2>
      <div className="warranty-pair">{warranties.map(w => <article key={w.title}><h3>{w.title}</h3><p>{w.text}</p></article>)}</div>
      <a className="lp-text-link" href={`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Hi Laaba Phones! Could you confirm the software and phone-to-phone warranty terms for the model I am considering?")}`}>Ask about my device <ArrowUpRight size={17} /></a>
    </div></section>
    <section className="why-visit shell">
      <h2>Before you visit Gampaha</h2>
      <div><h3>Shortlist the exact device</h3><p>Send us the listing and ask about availability, condition, battery health and repair history. At the counter, try the camera, screen and speaker yourself and check which accessories are included.</p>
      <Link className="lp-text-link" to="/phones">Browse phones <ArrowUpRight size={16} /></Link></div>
      <div><h3>Bring your phone for exchange</h3><p>Open Need help and choose Exchange my phone. Send the model, storage, RAM, colour and box details. Ask what else to bring for an inspection and confirm the exchange value with the team.</p>
      <Link className="lp-text-link" to="/stores/gampaha">Find the store <ArrowUpRight size={16} /></Link></div>
    </section>
    <HappyCustomers />
    <section className="why-blog shell">
      <div className="lp-section-heading"><h2>From the Laaba Phones blog</h2>
        <Link className="lp-text-link" to="/blog">All buying guides <ArrowUpRight size={17} /></Link></div>
      <GuideCards items={guides.slice(0, 3)} />
    </section>
  </main>;
}
