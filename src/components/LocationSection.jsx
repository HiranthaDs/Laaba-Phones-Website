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
  const [nearby, setNearby] = useState(false);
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
        <div className="atlas-location">
          <div className="atlas-map-top">
            <span>
              <i /> GAMPAHA, SRI LANKA
            </span>
          </div>
          <Suspense fallback={null}>
            {nearby && <LocationMap key={mapAttempt} onReady={onReady} onFailure={onFailure} />}
          </Suspense>
          <div className="atlas-map-fade" aria-hidden="true" />
          {nearby && !mapReady && !mapFailed && (
            <div className="atlas-map-status" role="status">
              <span /> Loading 3D map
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
              <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                Open Google Maps
              </a>
            </div>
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
        </div>
      </div>
    </section>
  );
}
