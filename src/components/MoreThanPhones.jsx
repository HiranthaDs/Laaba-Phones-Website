import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import photos from "../data/customer-photos.json";

export default function MoreThanPhones() {
  const section = useRef(null);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setRevealed(true);
        observer.disconnect();
      }
    });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section ref={section} className={`lp-why more-phones ${revealed ? "is-revealed" : ""}`} aria-labelledby="more-phones-title">
      <div className="shell more-phones-inner">
        <div>
          <h2 id="more-phones-title">More than <em>just phones</em></h2>
          <Link to="/why-laaba" className="lp-button yellow">Why Laaba <ArrowUpRight size={18} /></Link>
        </div>
        <div className="customer-prints" aria-hidden="true">
          {photos.slice(0, 3).map(({ id }) => (
            <img key={id} src={`/assets/happy-customers/${id}.webp`} alt="" loading="lazy" width="600" height="800" />
          ))}
        </div>
      </div>
    </section>
  );
}
