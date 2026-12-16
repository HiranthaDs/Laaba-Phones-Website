import { Link, Outlet } from "react-router-dom";
import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import StoreHeader, { StoreBrand } from "./StoreHeader";
import PageTransition from "./PageTransition";
import ChristmasSeason from "./ChristmasSeason";
import FloatingWhatsApp from "./FloatingWhatsApp";
import { CONFIG } from "../config";
export default function Layout() {
  return (
    <div className="app-shell laaba-app">
      <ChristmasSeason />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <StoreHeader />
      <PageTransition>
        <Outlet />
      </PageTransition>
      <FloatingWhatsApp />
      <footer className="lp-footer">
        <div className="shell">
          <div className="lp-footer-top">
            <div>
              <span className="lp-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
              <h2>
                Good phones.
                <br />
                Better possibilities.
              </h2>
              <a
                className="lp-button yellow"
                href={`https://wa.me/${CONFIG.whatsapp}`}
                target="_blank"
                rel="noreferrer"
              >
                Let's find your phone <ArrowUpRight size={19} />
              </a>
            </div>
            <div className="lp-footer-links">
              <div>
                <h3>Explore</h3>
                <Link to="/phones?condition=preowned">Pre-owned phones</Link>
                <Link to="/phones">All phones</Link>
                <Link to="/iphones-gampaha">iPhones in Gampaha</Link>
                <Link to="/google-pixel-gampaha">Google Pixel in Gampaha</Link>
                <Link to="/accessories">Accessories</Link>
                <Link to="/why-laaba">Why Laaba Phones</Link>
                <Link to="/blog">Buying guides</Link>
                <Link to="/cart">Your bag</Link>
              </div>
              <div>
                <h3>Come say hello</h3>
                <Link to="/stores/gampaha">
                  <MapPin size={16} /> Gampaha, Sri Lanka
                </Link>
                <p>{CONFIG.locations[0]}</p>
                <a href={`tel:${CONFIG.phone}`}>
                  <Phone size={16} /> 077 901 9714
                </a>
                <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                  Find us on Google <ArrowUpRight size={15} />
                </a>
              </div>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <Link to="/">
              <StoreBrand />
            </Link>
            <span>© {new Date().getFullYear()} Laaba Phones.</span>
            <a href="https://www.hichweb.com" target="_blank" rel="noreferrer">
              Website by HICH WEB ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
