import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { customerEmbed, customerAlbum } from "../lib/customerPost";

function CustomerPostEmbed() {
  const container = useRef(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / 500));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="lp-customer-embed">
      <iframe title="Happy customers at Laaba Phones on Facebook" src={customerEmbed}
        width="500" height="646" style={{ transform: `scale(${scale})` }} loading="lazy" allowFullScreen
        allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" />
    </div>
  );
}

export default function HappyCustomers() {
  const [showPost, setShowPost] = useState(false);
  return (
    <section className="lp-customers" aria-labelledby="customers-heading">
      <div className="shell">
        <div className="lp-section-heading">
          <h2 id="customers-heading">Happy customers.</h2>
          <a className="lp-text-link" href={customerAlbum} target="_blank" rel="noreferrer">
            View album on Facebook <ArrowUpRight size={17} />
          </a>
        </div>
        <iframe className="lp-gallery-frame" title="Happy customers photo slideshow"
          src="/customer-gallery.html" loading="lazy" />
        <details className="lp-original-post" onToggle={(event) => setShowPost(event.currentTarget.open)}>
          <summary>View original Facebook post</summary>
          {showPost && <CustomerPostEmbed />}
        </details>
      </div>
    </section>
  );
}
