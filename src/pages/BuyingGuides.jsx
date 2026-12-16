import { Link, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { articleSchema, blogTitle, blogDescription, guides } from "../data/buyingGuides";
import { SITE_URL } from "../lib/seo";
import { useDocumentMeta } from "../hooks/useDocumentMeta";
import NotFound from "./NotFound";

function GuideImage({ guide, lead = false }) {
  const path = `/assets/seo/${guide.image}`;
  return <img src={`${path}-800.webp`} srcSet={`${path}-800.webp 800w, ${path}-1600.webp 1600w`}
    sizes={lead ? "(max-width: 960px) 100vw, 960px" : "(max-width: 700px) 100vw, 420px"}
    width="800" height="450" alt={guide.alt} loading={lead ? "eager" : "lazy"} />;
}

export function GuideCards({ items = guides }) {
  return <div className="guide-cards">
    {items.map(guide => <Link className="guide-card" to={`/blog/${guide.slug}`} key={guide.slug}>
      <GuideImage guide={guide} />
      <div><h3>{guide.title}</h3><p>{guide.description}</p><ArrowUpRight size={22} aria-hidden="true" /></div>
    </Link>)}
  </div>;
}

export function BlogIndex() {
  useDocumentMeta(blogTitle, blogDescription, { canonical: "/blog" });
  return <main className="editorial-index shell">
    <Link className="lp-text-link" to="/why-laaba">Why Laaba</Link>
    <h1>Phone buying guides</h1>
    <p className="editorial-intro">{blogDescription}</p>
    <GuideCards />
  </main>;
}

function Article({ guide }) {
  useDocumentMeta(`${guide.title} | Laaba Phones`, guide.description, {
    canonical: `/blog/${guide.slug}`, type: "article", image: `/assets/seo/${guide.image}-1600.webp`,
    imageAlt: guide.alt, structuredData: [articleSchema(guide, SITE_URL)],
  });
  return <main className="editorial-index shell">
    <article className="guide-article">
      <Link to="/blog" className="lp-text-link">Buying guides</Link>
      <h1>{guide.title}</h1><p className="editorial-intro">{guide.description}</p>
      <GuideImage guide={guide} lead />
      <div className="guide-prose">
        {guide.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
        <Link className="lp-button dark" to={guide.to}>{guide.action} <ArrowUpRight size={17} /></Link>
      </div>
    </article>
    <section className="related-guides"><h2>More buying guides</h2><GuideCards items={guides.filter(item => item !== guide)} /></section>
  </main>;
}

export function BlogArticle() {
  const { slug } = useParams();
  const guide = guides.find(item => item.slug === slug);
  return guide ? <Article guide={guide} /> : <NotFound />;
}
