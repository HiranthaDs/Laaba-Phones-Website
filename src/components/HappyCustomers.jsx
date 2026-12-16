import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { customerEmbed } from "../lib/customerPost";
import CustomerPhotoGrid from "./CustomerPhotoGrid";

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
          <Link className="lp-text-link" to="/happy-customers">
            See all customer photos <ArrowUpRight size={17} />
          </Link>
        </div>
        <CustomerPhotoGrid limit={4} />
        <details className="lp-original-post" onToggle={(event) => setShowPost(event.currentTarget.open)}>
          <summary>View original Facebook post</summary>
          {showPost && <CustomerPostEmbed />}
        </details>
      </div>
    </section>
  );
}
