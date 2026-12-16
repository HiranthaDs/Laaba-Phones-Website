import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export default function MoreThanPhones() {
  return (
    <section className="lp-why more-phones" aria-labelledby="more-phones-title">
      <div className="shell more-phones-inner">
        <div>
          <h2 id="more-phones-title">More than just phones.</h2>
          <p>Helpful advice, phone exchanges and support from your local Laaba Phones team in Gampaha.</p>
        </div>
        <Link to="/why-laaba" className="lp-text-link">Why Laaba Phones <ArrowUpRight size={18} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
