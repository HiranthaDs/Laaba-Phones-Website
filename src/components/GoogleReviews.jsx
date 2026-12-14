import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play, Search } from "lucide-react";
import reviews from "../data/reviews.json";
import { CONFIG } from "../config";
import "../styles/google-reviews.css";

function GoogleMark() {
  return (
    <svg
      className="gr-google-mark"
      viewBox="0 0 24 24"
      aria-label="Google"
      role="img"
    >
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.36Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.61 0-4.83-1.77-5.62-4.15H3.04v2.59A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.38 13.9a6 6 0 0 1 0-3.8V7.51H3.04a10 10 0 0 0 0 8.98l3.34-2.59Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.95c1.47 0 2.79.51 3.82 1.52l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.96 5.51l3.34 2.59C7.17 7.72 9.39 5.95 12 5.95Z"
      />
    </svg>
  );
}
function Stars({ rating = 5 }) {
  return (
    <span
      className="gr-stars"
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill={i < rating ? "#fbbc04" : "#dadce0"}
        >
          <path d="m12 2 3.09 6.26L22 9.27l-5 4.87L18.18 21 12 17.75 5.82 21 7 14.14 2 9.27l6.91-1.01Z" />
        </svg>
      ))}
    </span>
  );
}
export default function GoogleReviews() {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pageVisible, setPageVisible] = useState(!document.hidden);
  const [position, setPosition] = useState(0);
  const root = useRef(null);
  const rail = useRef(null);
  const filtered = reviews.filter((r) =>
    `${r.name} ${r.text}`.toLowerCase().includes(query.toLowerCase()),
  );
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(root.current);
    const visibility = () => setPageVisible(!document.hidden);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      if (media.matches) setPlaying(false);
    };
    document.addEventListener("visibilitychange", visibility);
    media.addEventListener("change", motion);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      media.removeEventListener("change", motion);
    };
  }, []);
  function advance(direction) {
    const node = rail.current;
    if (!node || !node.children.length) return;
    const step = node.children[0].getBoundingClientRect().width + 20;
    const max = node.scrollWidth - node.clientWidth;
    const next =
      direction > 0 && node.scrollLeft >= max - 2
        ? 0
        : direction < 0 && node.scrollLeft <= 2
          ? max
          : node.scrollLeft + direction * step;
    node.scrollTo({
      left: next,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  useEffect(() => {
    if (
      !playing ||
      hovered ||
      !visible ||
      !pageVisible ||
      expanded ||
      query ||
      filtered.length < 2
    )
      return;
    const timer = setInterval(() => advance(1), 5000);
    return () => clearInterval(timer);
  }, [
    playing,
    hovered,
    visible,
    pageVisible,
    expanded,
    query,
    filtered.length,
  ]);
  return (
    <section
      ref={root}
      className="lp-reviews shell google-reviews-section"
      id="reviews"
      aria-label="Customer reviews"
    >
      <div className="lp-section-heading">
        <div>
          <span className="lp-kicker">THE WORD AROUND GAMPAHA</span>
          <h2>Good phones. Happy people.</h2>
        </div>
        <span className="gr-heading-note">
          Real experiences. In their own words.
        </span>
      </div>
      <div
        className="gr-widget"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={(event) => {
          if (!event.target.closest("[data-review-playback]"))
            setPlaying(false);
        }}
      >
        <div className="gr-summary">
          <div className="gr-brand-rating">
            <div className="gr-wordmark">
              <img
                src="/assets/google-logo.png"
                width="92"
                height="30"
                alt="Google"
              />
              <span>Reviews</span>
            </div>
            <div className="gr-rating">
              <strong>5.0</strong>
              <Stars />
              <a href={CONFIG.reviewsUrl} target="_blank" rel="noreferrer">
                42 reviews
              </a>
            </div>
          </div>
          <a
            className="gr-google-button"
            href={CONFIG.reviewsUrl}
            target="_blank"
            rel="noreferrer"
          >
            <GoogleMark />
            See reviews on Google
          </a>
        </div>
        <div className="gr-toolbar">
          <label className="gr-search">
            <Search size={18} />
            <span className="sr-only">Search reviews</span>
            <input
              type="search"
              placeholder="Search reviews"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setPosition(0);
                rail.current?.scrollTo({ left: 0, behavior: "instant" });
              }}
            />
          </label>
          <div className="gr-navigation">
            <span>
              {filtered.length ? position + 1 : 0} / {filtered.length}
            </span>
            <button
              data-review-playback
              aria-label={
                playing ? "Pause review slideshow" : "Play review slideshow"
              }
              disabled={expanded || !!query}
              onClick={() => setPlaying(!playing)}
            >
              {playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
            <button
              aria-label="Previous reviews"
              disabled={expanded || filtered.length < 2}
              onClick={() => {
                setPlaying(false);
                advance(-1);
              }}
            >
              <ArrowLeft size={19} />
            </button>
            <button
              aria-label="Next reviews"
              disabled={expanded || filtered.length < 2}
              onClick={() => {
                setPlaying(false);
                advance(1);
              }}
            >
              <ArrowRight size={19} />
            </button>
          </div>
        </div>
        <div
          ref={rail}
          className={`gr-rail${expanded ? " gr-expanded" : ""}`}
          aria-label="Google customer reviews"
          aria-roledescription={expanded ? undefined : "carousel"}
          tabIndex={0}
          onTouchStart={() => setPlaying(false)}
          onKeyDown={(event) => {
            if (
              !expanded &&
              (event.key === "ArrowRight" || event.key === "ArrowLeft")
            ) {
              event.preventDefault();
              setPlaying(false);
              advance(event.key === "ArrowRight" ? 1 : -1);
            }
          }}
          onScroll={(event) => {
            const node = event.currentTarget;
            const step =
              (node.children[0]?.getBoundingClientRect().width || 1) + 20;
            setPosition(Math.round(node.scrollLeft / step));
          }}
        >
          {filtered.map((review) => (
            <article
              className="google-review gr-card"
              key={`${review.name}-${review.date}-${review.text}`}
            >
              <div className="gr-person">
                <span
                  className="gr-avatar"
                  style={{
                    background: ["#3367d6", "#7b1fa2", "#00897b", "#c45100"][
                      reviews.indexOf(review) % 4
                    ],
                  }}
                  aria-hidden="true"
                >
                  {review.name
                    .replace(/\*/g, "")
                    .trim()
                    .slice(0, 1)
                    .toUpperCase()}
                </span>
                <div>
                  <strong>{review.name}</strong>
                  <small>{review.meta}</small>
                </div>
                <GoogleMark />
              </div>
              <div className="gr-card-rating">
                <Stars rating={review.rating} />
                <span title="Date as shown in the supplied Google review capture">
                  {review.date}
                </span>
              </div>
              <p>{review.text.replace(/… More$/, "…")}</p>
              {review.excerpt && (
                <a
                  className="gr-more"
                  href={CONFIG.reviewsUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read more on Google
                </a>
              )}
            </article>
          ))}
        </div>
        {!filtered.length && (
          <p className="gr-empty" role="status">
            No reviews match your search.
          </p>
        )}
        <div className="gr-footer">
          <p>
            Google rating at capture: 5.0 from 42 reviews. All {reviews.length}{" "}
            supplied reviews shown; dates and excerpts reflect that capture.
          </p>
          <button
            onClick={() => {
              setExpanded(!expanded);
              setPlaying(false);
              setPosition(0);
              rail.current?.scrollTo({ left: 0, behavior: "instant" });
            }}
          >
            {expanded ? "Back to slideshow" : "View all reviews"}
          </button>
        </div>
      </div>
    </section>
  );
}
