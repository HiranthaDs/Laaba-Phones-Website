import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import photos from "../data/customer-photos.json";
import { customerAlbum } from "../lib/customerPost";
import "../styles/customer-gallery.css";

const albumSet = new URL(customerAlbum).searchParams.get("set");

export default function CustomerSlideshow() {
  const container = useRef(null);
  const touchStart = useRef(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(() => !matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  const [perView, setPerView] = useState(() => matchMedia("(min-width: 761px)").matches ? 4 : 2);
  const count = photos.length;
  const advance = (step) => setActive(index => (index + step + count) % count);
  const move = (step) => { setPlaying(false); advance(step); };

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(container.current);
    const media = matchMedia("(min-width: 761px)");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const resize = () => setPerView(media.matches ? 4 : 2);
    const reduce = () => { if (motion.matches) setPlaying(false); };
    const visibility = () => setPageVisible(!document.hidden);
    media.addEventListener("change", resize);
    motion.addEventListener("change", reduce);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", resize);
      motion.removeEventListener("change", reduce);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  const rotating = playing && visible && pageVisible && !hovered && !focused;
  useEffect(() => {
    if (!visible || !count) return;
    const next = new Image();
    next.src = `/assets/happy-customers/${photos[(active + perView) % count].id}.webp`;
  }, [active, perView, count, visible]);

  useEffect(() => {
    if (!rotating || count <= perView) return;
    const timer = setInterval(() => setActive(index => (index + 1) % count), 4500);
    return () => clearInterval(timer);
  }, [rotating, count, perView]);

  if (!count) return null;
  return (
    <div ref={container} className="customer-slideshow" role="region" aria-roledescription="carousel" aria-label="Laaba Phones customer photos"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      onKeyDown={event => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); }
      }}>
      <div className="customer-slides" style={{ "--customer-columns": perView }} aria-live={rotating ? "off" : "polite"}
        onTouchStart={event => { touchStart.current = event.touches[0].clientX; }}
        onTouchEnd={event => {
          if (touchStart.current === null) return;
          const delta = event.changedTouches[0].clientX - touchStart.current;
          if (Math.abs(delta) > 45) move(delta > 0 ? -1 : 1);
          touchStart.current = null;
        }}>
        {Array.from({ length: Math.min(perView, count) }, (_, offset) => {
          const index = (active + offset) % count;
          const { id } = photos[index];
          return <a key={id} className="customer-slide" href={`https://www.facebook.com/photo/?fbid=${id}&set=${albumSet}`}
            target="_blank" rel="noreferrer" aria-label={`Open customer photo ${index + 1} of ${count} on Facebook`}>
            <img src={`/assets/happy-customers/${id}.webp`} width="600" height="800" loading="lazy" decoding="async"
              alt={`Happy customer at Laaba Phones in Gampaha, photo ${index + 1}`} />
          </a>;
        })}
      </div>
      <div className="customer-slide-controls">
        <p>Photo {active + 1} of {count} <span>· From our Facebook album</span></p>
        <div>
          <button type="button" aria-label="Previous customer photo" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
          <button type="button" aria-label={playing ? "Pause customer slideshow" : "Play customer slideshow"} onClick={() => setPlaying(value => !value)}>
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </button>
          <button type="button" aria-label="Next customer photo" onClick={() => move(1)}><ChevronRight size={19} /></button>
        </div>
      </div>
    </div>
  );
}
