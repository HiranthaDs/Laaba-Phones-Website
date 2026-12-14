import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ArrowUpRight, MapPin, Phone } from "lucide-react";
import { CONFIG } from "../config";
import "../styles/hero-slideshow.css";
import "../styles/location-section.css";
const LocationMap = lazy(() => import("./LocationMap"));
export default function LocationSection() {
  const sectionRef = useRef(null);
  const mobileMapDialog = useRef(null);
  const [nearby, setNearby] = useState(false);
  const [google, setGoogle] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const [mapAttempt, setMapAttempt] = useState(0);
  const onReady = useCallback(() => {
    setMapReady(true);
    setMapFailed(false);
  }, []);
  const onFailure = useCallback(() => setMapFailed(true), []);
  const store = CONFIG.stores[0];
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: "600px" },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={sectionRef}
      className="atlas-hero atlas-location-section"
      id="visit-gampaha"
      aria-labelledby="location-title"
    >
      <div className="shell">
        <div className="atlas-chapter">
          <span>
            <i /> LAABA PHONES / GAMPAHA
          </span>
          <span>COME SEE US IN PERSON</span>
        </div>
        <div className="atlas-heading">
          <h2 id="location-title">
            Find us in Gampaha.
            <br />
            <span>Your next stop starts here.</span>
          </h2>
          <div>
            <p>
              Visit Laaba Phones, explore the neighbourhood and get directions
              to our exact store location.
            </p>
            <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
              Get directions <ArrowUpRight size={17} />
            </a>
          </div>
        </div>
        <div className={`atlas-location ${google ? "is-google" : ""}`}>
          <div className="atlas-map-top">
            <span>
              <i /> GAMPAHA, SRI LANKA
            </span>
            <div role="group" aria-label="Map view">
              <button
                aria-pressed={!google}
                onClick={() => {
                  setGoogle(false);
                  setMapFailed(false);
                  if (google || mapFailed) {
                    setMapReady(false);
                    setMapAttempt((value) => value + 1);
                  }
                }}
              >
                3D view
              </button>
              <button aria-pressed={google} onClick={() => setGoogle(true)}>
                Google Maps <ArrowUpRight size={12} />
              </button>
            </div>
          </div>
          {!google && (
            <>
              <Suspense fallback={null}>
                <LocationMap
                  key={mapAttempt}
                  onReady={onReady}
                  onFailure={onFailure}
                />
              </Suspense>
              <div className="atlas-map-fade" aria-hidden="true" />
              {!mapReady && !mapFailed && (
                <div className="atlas-map-status" role="status">
                  <span /> Loading live 3D map?
                </div>
              )}
              {mapFailed && (
                <div className="atlas-map-retry" role="status">
                  <span>The 3D map is taking longer to connect.</span>
                  <button
                    onClick={() => {
                      setMapFailed(false);
                      setMapReady(false);
                      setMapAttempt((value) => value + 1);
                    }}
                  >
                    Retry 3D map
                  </button>
                  <button onClick={() => setGoogle(true)}>
                    Open Google Maps
                  </button>
                </div>
              )}
            </>
          )}
          {google && (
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
                <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                  Visit our store <ArrowUpRight size={15} />
                </a>
                <a href={`tel:${CONFIG.phone}`} aria-label="Call Laaba Phones">
                  <Phone size={15} />
                </a>
              </div>
            </div>
          </div>
          <span className="atlas-coordinates">
            7.094039° N &nbsp; 79.993680° E
          </span>
          <button
            className="atlas-mobile-map-open"
            type="button"
            aria-label="Open Laaba Phones store options"
            onClick={() => mobileMapDialog.current?.showModal()}
          />
        </div>
        <dialog ref={mobileMapDialog} className="atlas-mobile-map-dialog" aria-labelledby="mobile-map-title">
          <button
            className="atlas-mobile-map-close"
            type="button"
            aria-label="Close store options"
            onClick={() => mobileMapDialog.current?.close()}
          >
            ×
          </button>
          <span className="atlas-mobile-map-kicker">VISIT LAABA PHONES</span>
          <h3 id="mobile-map-title">How can we help?</h3>
          <p>{store.address}, Sri Lanka</p>
          <div className="atlas-mobile-map-actions">
            <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
              <MapPin size={18} /> Get directions <ArrowUpRight size={16} />
            </a>
            <a href={`tel:${CONFIG.phone}`}>
              <Phone size={18} /> Call {CONFIG.phone} <ArrowUpRight size={16} />
            </a>
            <a href={`https://wa.me/${CONFIG.whatsapp}`} target="_blank" rel="noreferrer">
              Ask on WhatsApp <ArrowUpRight size={16} />
            </a>
          </div>
        </dialog>
      </div>
    </section>
  );
}
