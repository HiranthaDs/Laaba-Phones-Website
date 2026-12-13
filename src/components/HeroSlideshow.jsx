import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Pause,
  Play,
  MapPin,
  Phone,
  ShieldCheck,
  ScanLine,
  MessageCircle,
} from "lucide-react";
import { CONFIG } from "../config";
import { useCatalog } from "../context/CatalogContext";
import { getPricing, formatPrice } from "../lib/catalog";
import { conditionGroup } from "../lib/condition";
import SmartImage from "./SmartImage";
import "../styles/hero-slideshow.css";

const LocationMap = lazy(() => import("./LocationMap"));
const slides = [
  "Find us in Gampaha",
  "The Laaba community",
  "Explore the collection",
];

export default function HeroSlideshow() {
  const { products, loading } = useCatalog();
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(true);
  const [google, setGoogle] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const root = useRef(null);
  const onReady = useCallback(() => setMapReady(true), []);
  const onFailure = useCallback(() => setMapFailed(true), []);
  const store = CONFIG.stores[0];
  const selected = products
    .filter(
      (p) =>
        p.category === "Mobile" &&
        p.Stock_Qty !== 0 &&
        !/sold.?out|out.?of.?stock/i.test(p.Status || ""),
    )
    .sort(
      (a, b) =>
        Number(conditionGroup(b.Condition) === "preowned") -
        Number(conditionGroup(a.Condition) === "preowned"),
    )
    .slice(0, 3);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      if (media.matches) setPlaying(false);
    };
    const hidden = () => {
      if (document.hidden) setPlaying(false);
    };
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.25 },
    );
    observer.observe(root.current);
    media.addEventListener("change", motion);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  useEffect(() => {
    if (!playing || hovered || !visible || google) return;
    const timer = setTimeout(
      () => setActive((value) => (value + 1) % slides.length),
      12000,
    );
    return () => clearTimeout(timer);
  }, [active, playing, hovered, visible, google]);
  const go = (index) => {
    setActive((index + slides.length) % slides.length);
    setPlaying(false);
  };

  return (
    <section
      ref={root}
      className="atlas-hero"
      aria-label="Discover Laaba Phones"
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (!event.target.closest("[data-playback]")) setPlaying(false);
      }}
    >
      <div className="shell">
        <div className="atlas-chapter">
          <span>
            <i /> LAABA PHONES / GAMPAHA
          </span>
          <span>GOOD PHONES. REAL PEOPLE.</span>
        </div>
        <div className="atlas-slides" aria-live={playing ? "off" : "polite"}>
          <div
            hidden={active !== 0}
            className="atlas-slide"
            role="group"
            aria-roledescription="slide"
            aria-label="1 of 3: Find us in Gampaha"
          >
            <div className="atlas-heading">
              <h1>
                Your next upgrade.
                <br />
                <span>Right here in Gampaha.</span>
              </h1>
              <div>
                <p>
                  Find the phone. Meet the people.
                  <br />
                  Visit Laaba Phones and make your next upgrade a little more
                  personal.
                </p>
                <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                  Get directions <ArrowUpRight size={17} />
                </a>
              </div>
            </div>
            <div
              className={`atlas-location ${google || mapFailed ? "is-google" : ""}`}
            >
              <div className="atlas-map-top">
                <span>
                  <i /> GAMPAHA, SRI LANKA
                </span>
                <div role="group" aria-label="Map view">
                  <button
                    aria-pressed={!google && !mapFailed}
                    onClick={() => {
                      setGoogle(false);
                      setMapFailed(false);
                      if (google || mapFailed || !interactive)
                        setMapReady(false);
                      setInteractive(true);
                    }}
                  >
                    3D view
                  </button>
                  <button
                    aria-pressed={google || mapFailed}
                    onClick={() => setGoogle(true)}
                  >
                    Google Maps <ArrowUpRight size={12} />
                  </button>
                </div>
              </div>
              {!google && !mapFailed && (
                <>
                  {interactive && (
                    <Suspense fallback={null}>
                      <LocationMap onReady={onReady} onFailure={onFailure} />
                    </Suspense>
                  )}
                  {!mapReady && (
                    <img
                      className="atlas-map-preview"
                      src="/assets/gampaha-map-preview.jpg"
                      width="1320"
                      height="480"
                      fetchPriority="high"
                      loading="eager"
                      alt="3D overview of Gampaha with a red pin at Laaba Phones, 7.0940394 N, 79.9936803 E"
                    />
                  )}
                  <div className="atlas-map-fade" aria-hidden="true" />
                  {!mapReady && (
                    <div className="atlas-map-activate">
                      <button
                        className="atlas-button"
                        disabled={interactive}
                        onClick={() => setInteractive(true)}
                      >
                        {interactive
                          ? "Opening interactive map…"
                          : "Explore the 3D map"}{" "}
                        <ArrowUpRight size={16} />
                      </button>
                      <span role="status">
                        {interactive
                          ? "You can still open directions while the map loads."
                          : "Drag, zoom and explore the neighbourhood."}
                      </span>
                    </div>
                  )}
                  {!mapReady && (
                    <div className="atlas-preview-attribution">
                      <a
                        href="https://openfreemap.org/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        OpenFreeMap
                      </a>{" "}
                      ·{" "}
                      <a
                        href="https://openmaptiles.org/"
                        target="_blank"
                        rel="noreferrer"
                      >
                        © OpenMapTiles
                      </a>{" "}
                      ·{" "}
                      <a
                        href="https://www.openstreetmap.org/copyright"
                        target="_blank"
                        rel="noreferrer"
                      >
                        © OpenStreetMap
                      </a>
                    </div>
                  )}
                </>
              )}
              {(google || mapFailed) && (
                <iframe
                  src={store.embed}
                  width="800"
                  height="600"
                  title="Exact Laaba Phones location on Google Maps"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              )}
              <div className="atlas-address">
                <span className="atlas-address-icon">
                  <MapPin size={20} />
                </span>
                <div>
                  <strong>Laaba Phones</strong>
                  <p>
                    {store.streetAddress}
                    <br />
                    Gampaha, Sri Lanka
                  </p>
                  <div>
                    <a
                      href={CONFIG.reviewsUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Visit our store <ArrowUpRight size={15} />
                    </a>
                    <a
                      href={`tel:${CONFIG.phone}`}
                      aria-label="Call Laaba Phones"
                    >
                      <Phone size={15} />
                    </a>
                  </div>
                </div>
              </div>
              <span className="atlas-coordinates">
                7.094039° N &nbsp; 79.993680° E
              </span>
            </div>
          </div>
          <div
            hidden={active !== 1}
            className="atlas-slide"
            role="group"
            aria-roledescription="slide"
            aria-label="2 of 3: The Laaba community"
          >
            <div className="atlas-heading">
              <h1>
                Great phones.
                <br />
                <span>Even better company.</span>
              </h1>
              <div>
                <p>
                  Join more than 10,000 customers who have made Laaba Phones
                  part of their story.
                </p>
                <Link to="/#reviews">
                  Meet our community <ArrowUpRight size={17} />
                </Link>
              </div>
            </div>
            <div className="atlas-community">
              <div className="atlas-community-stat">
                <span className="atlas-overline">
                  <i /> A GROWING LAABA COMMUNITY
                </span>
                <strong>
                  10,000<span>+</span>
                </strong>
                <span className="atlas-stat-label">
                  customers. Countless connections.
                </span>
                <div className="atlas-community-note">
                  <span>01 / PEOPLE FIRST</span>
                  <p>
                    A smartphone is personal.
                    <br />
                    So is the way we help you choose one.
                  </p>
                  <a
                    className="atlas-button"
                    href={`https://wa.me/${CONFIG.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Find your next phone <ArrowUpRight size={18} />
                  </a>
                </div>
              </div>
              <div className="atlas-trust-list">
                {[
                  [
                    ScanLine,
                    "A closer look. A clearer choice.",
                    "Ask about the exact device, its battery health and condition before you decide.",
                  ],
                  [
                    ShieldCheck,
                    "Know what comes with it.",
                    "Get clear answers about warranty, accessories and the final price.",
                  ],
                  [
                    MessageCircle,
                    "Real people, right here.",
                    "Talk to our Gampaha team online, or come in and meet us in person.",
                  ],
                ].map(([Icon, title, copy], index) => (
                  <article key={title}>
                    <span>0{index + 1}</span>
                    <Icon size={25} />
                    <h2>{title}</h2>
                    <p>{copy}</p>
                  </article>
                ))}
              </div>
            </div>
          </div>
          <div
            hidden={active !== 2}
            className="atlas-slide"
            role="group"
            aria-roledescription="slide"
            aria-label="3 of 3: Explore the collection"
          >
            <div className="atlas-heading">
              <h1>
                A new chapter.
                <br />
                <span>A phone to match.</span>
              </h1>
              <div>
                <p>
                  Explore our current collection. Compare the details, find your
                  fit, and ask us about the device you love.
                </p>
                <Link to="/phones?condition=preowned">
                  Shop pre-owned <ArrowUpRight size={17} />
                </Link>
              </div>
            </div>
            <div className="atlas-inventory">
              <div className="atlas-inventory-top">
                <span className="atlas-overline">
                  <i /> FROM OUR CURRENT COLLECTION
                </span>
                <Link to="/shop">
                  View all {products.length || ""} products{" "}
                  <ArrowUpRight size={15} />
                </Link>
              </div>
              <div className="atlas-device-grid">
                {selected.map((product, index) => (
                  <Link
                    key={product.Product_ID}
                    className="atlas-device"
                    to={`/product/${encodeURIComponent(product.Product_ID)}`}
                  >
                    <span className="atlas-device-index">
                      0{index + 1} / {product.Condition || "Confirm condition"}
                    </span>
                    <div className="atlas-device-art">
                      <SmartImage
                        src={product.Image_URL1}
                        alternatives={product.images}
                        imageWidth={600}
                        alt={product.Product_Name}
                      />
                    </div>
                    <div className="atlas-device-caption">
                      <div>
                        <span>{product.Brand}</span>
                        <h2>{product.Product_Name}</h2>
                        <p>
                          {getPricing(product).current
                            ? formatPrice(getPricing(product).current)
                            : "Ask for price"}
                        </p>
                      </div>
                      <span className="atlas-device-arrow">
                        <ArrowUpRight size={21} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
              {!selected.length && (
                <div className="atlas-inventory-empty">
                  <MapPin size={25} />
                  <h2>
                    {loading
                      ? "Your next upgrade is on its way…"
                      : "Let’s find your next phone."}
                  </h2>
                  <p>
                    {loading
                      ? "Loading the current collection."
                      : "Ask our team about the latest availability."}
                  </p>
                  <Link className="atlas-button" to="/phones">
                    Explore phones <ArrowUpRight size={18} />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="atlas-controls">
          <div
            className="atlas-slide-tabs"
            role="group"
            aria-label="Choose hero slide"
          >
            {slides.map((label, index) => (
              <button
                key={label}
                onClick={() => go(index)}
                aria-pressed={active === index}
                aria-label={`Show slide ${index + 1}: ${label}`}
                className={active === index ? "active" : ""}
              >
                <span>0{index + 1}</span>
                <b>{label}</b>
                <i />
              </button>
            ))}
          </div>
          <div className="atlas-arrows">
            <span>
              0{active + 1}
              <small> / 03</small>
            </span>
            <button
              data-playback
              aria-label={playing ? "Pause slideshow" : "Play slideshow"}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button aria-label="Previous slide" onClick={() => go(active - 1)}>
              <ArrowLeft size={18} />
            </button>
            <button aria-label="Next slide" onClick={() => go(active + 1)}>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
