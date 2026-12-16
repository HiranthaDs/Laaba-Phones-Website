import { Link, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { articleSchema, blogTitle, blogDescription, guides } from "../data/buyingGuides";
import { SITE_URL, breadcrumbSchema } from "../lib/seo";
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
  useDocumentMeta(blogTitle, blogDescription, { canonical: "/blog", structuredData: [
    { "@context": "https://schema.org", "@type": "Blog", name: blogTitle, description: blogDescription, url: `${SITE_URL}/blog` },
    breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Buying guides", path: "/blog" }]),
  ] });
  return <main className="editorial-index shell">
    <Link className="lp-text-link" to="/why-laaba">Why Laaba Phones</Link>
    <h1>Phone buying guides</h1>
    <p className="editorial-intro">{blogDescription}</p>
    <GuideCards />
  </main>;
}

function Article({ guide }) {
  useDocumentMeta(`${guide.title} | Laaba Phones`, guide.description, {
    canonical: `/blog/${guide.slug}`, type: "article", image: `/assets/seo/${guide.image}-1600.webp`,
    imageAlt: guide.alt, structuredData: [articleSchema(guide, SITE_URL), breadcrumbSchema([
      { name: "Home", path: "/" }, { name: "Buying guides", path: "/blog" }, { name: guide.title, path: `/blog/${guide.slug}` },
    ])],
  });
  return <main className="editorial-index shell">
    <article className="guide-article">
      <Link to="/blog" className="lp-text-link">Buying guides</Link>
      <h1>{guide.title}</h1><p className="editorial-intro">{guide.description}</p>
      <p className="guide-byline">By <Link to="/stores/gampaha">Laaba Phones</Link>{guide.dateModified && <> · Updated <time dateTime={guide.dateModified}>{new Date(`${guide.dateModified}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time></>}</p>
      <GuideImage guide={guide} lead />
      <div className="guide-prose">
        {guide.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}
        {guide.sources && <aside className="guide-sources"><h2>Manufacturer guidance</h2><ul>{guide.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a></li>)}</ul></aside>}
        <Link className="lp-button dark" to={guide.to}>{guide.action} <ArrowUpRight size={17} /></Link>
      </div>
    </article>
    <section className="related-guides"><h2>More buying guides</h2><GuideCards items={guides.filter(item => item !== guide).slice(0, 3)} /></section>
  </main>;
}

export function BlogArticle() {
  const { slug } = useParams();
  const guide = guides.find(item => item.slug === slug);
  return guide ? <Article guide={guide} /> : <NotFound />;
}
