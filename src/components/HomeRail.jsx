import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";

function advance(track, direction) {
  const end = track.scrollWidth - track.clientWidth;
  const step = track.clientWidth + (parseFloat(getComputedStyle(track).columnGap) || 0);
  let target = track.scrollLeft + direction * step;
  if (direction > 0 && track.scrollLeft >= end - 2) target = 0;
  if (direction < 0 && track.scrollLeft <= 2) target = end;
  track.scrollTo({ left: target, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export default function HomeRail({ label, className, children, autoPlay = true }) {
  const track = useRef(null);
  const [overflow, setOverflow] = useState(false);
  const [visible, setVisible] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [playing, setPlaying] = useState(() => autoPlay && !matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const node = track.current;
    const resize = new ResizeObserver(() => setOverflow(node.scrollWidth > node.clientWidth + 2));
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    resize.observe(node);
    visibility.observe(node);
    return () => { resize.disconnect(); visibility.disconnect(); };
  }, [children.length]);

  useEffect(() => {
    if (!playing || !visible || !overflow || hovered) return;
    const timer = setInterval(() => advance(track.current, 1), 5500);
    return () => clearInterval(timer);
  }, [playing, visible, overflow, hovered]);

  function move(direction) {
    setPlaying(false);
    advance(track.current, direction);
  }

  return (
    <div className="lp-rail">
      <div ref={track} className={className} role="region" aria-label={label}
        onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setPlaying(false)} onPointerDown={() => setPlaying(false)} onWheel={() => setPlaying(false)}>
        {children}
      </div>
      {overflow && <div className="lp-rail-controls">
        <button aria-label={`Previous ${label}`} onClick={() => move(-1)}><ArrowLeft size={17} /></button>
        {autoPlay && <button aria-label={`${playing ? "Pause" : "Play"} ${label}`} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause size={16} /> : <Play size={16} />}
        </button>}
        <button aria-label={`Next ${label}`} onClick={() => move(1)}><ArrowRight size={17} /></button>
      </div>}
    </div>
  );
}
