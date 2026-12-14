import { useEffect, useRef, useState } from "react";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import { Pause, Play } from "lucide-react";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import mapStyle from "../data/gampaha-map-style.json";
import { CONFIG } from "../config";

setWorkerUrl(workerUrl);

export default function LocationMap({ onReady, onFailure }) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [orbit, setOrbit] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [visible, setVisible] = useState(true);
  const [foreground, setForeground] = useState(!document.hidden);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      if (media.matches) setOrbit(false);
    };
    const visibility = () => setForeground(!document.hidden);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.1 },
    );
    observer.observe(container.current);
    media.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    let map;
    let observer;
    let disposed = false;
    let loaded = false;
    // Slow mobile connections should keep their 3D view, not silently switch maps.
    const timer = setTimeout(() => {
      if (!loaded && !disposed) onFailure();
    }, 30000);
    const store = CONFIG.stores[0];
    const mobile = window.matchMedia(
      "(pointer: coarse), (max-width: 700px)",
    ).matches;
    try {
      const style = JSON.parse(JSON.stringify(mapStyle));
      map = new Map({
        container: container.current,
        style,
        center: [store.longitude, store.latitude],
        zoom: mobile ? 14.4 : 16.15,
        pitch: 54,
        bearing: -24,
        pixelRatio: Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2),
        attributionControl: { compact: true },
        scrollZoom: false,
        dragPan: !mobile,
        dragRotate: !mobile,
        touchZoomRotate: false,
        touchPitch: false,
        doubleClickZoom: !mobile,
        canvasContextAttributes: { antialias: !mobile },
      });
      mapRef.current = map;
      if (!mobile)
        map.addControl(
          new NavigationControl({ showCompass: true }),
          "top-right",
        );
      const pin = document.createElement("a");
      pin.className = "atlas-map-pin";
      pin.href = CONFIG.reviewsUrl;
      pin.target = "_blank";
      pin.rel = "noreferrer";
      pin.setAttribute(
        "aria-label",
        "Laaba Phones exact location — open in Google Maps",
      );
      pin.innerHTML =
        '<span class="atlas-pin-label"><b>Laaba Phones</b><small>YOUR NEXT UPGRADE STARTS HERE ↗</small></span><span class="atlas-pin-head"></span><span class="atlas-pin-stem"></span><span class="atlas-pin-ground"></span>';
      new Marker({ element: pin, anchor: "bottom" })
        .setLngLat([store.longitude, store.latitude])
        .addTo(map);
      // Vector content, rather than optional fonts/sprites, determines map readiness.
      map.on("sourcedata", (event) => {
        if (
          event.sourceId === "openmaptiles" &&
          event.tile?.state === "loaded" &&
          !disposed &&
          !loaded
        ) {
          loaded = true;
          clearTimeout(timer);
          setReady(true);
          onReady();
        }
      });
      map.on("error", () => {
        /* Transient tile/font failures may recover; the timer exposes retry controls. */
      });
      map.on("dragstart", () => setOrbit(false));
      map.on("zoomstart", (event) => {
        if (event.originalEvent) setOrbit(false);
      });
      observer = new ResizeObserver(() => map.resize());
      observer.observe(container.current);
    } catch {
      clearTimeout(timer);
      if (!disposed) onFailure();
    }
    return () => {
      disposed = true;
      clearTimeout(timer);
      observer?.disconnect();
      map?.remove();
      mapRef.current = null;
    };
  }, [onReady, onFailure]);
  useEffect(() => {
    if (!ready || !orbit || !visible || !foreground) return;
    let frame;
    let previous = 0;
    const animate = (time) => {
      if (previous && time - previous < 32) {
        frame = requestAnimationFrame(animate);
        return;
      }
      const delta = previous ? Math.min(time - previous, 100) : 0;
      previous = time;
      // A slow, constant orbit leaves the real shop coordinate at the centre.
      const map = mapRef.current;
      if (map) map.jumpTo({ bearing: map.getBearing() + delta * 0.002 });
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [ready, orbit, visible, foreground]);
  return (
    <>
      <div
        ref={container}
        className="atlas-map-canvas"
        aria-label="3D map of Laaba Phones in Gampaha"
      />
      {ready && (
        <button
          className="atlas-orbit-control"
          data-playback
          aria-label={orbit ? "Pause map orbit" : "Play map orbit"}
          onClick={() => setOrbit(!orbit)}
        >
          {orbit ? <Pause size={13} /> : <Play size={13} />}
          <span>{orbit ? "LIVE 3D / ORBITING" : "LIVE 3D / PAUSED"}</span>
        </button>
      )}
    </>
  );
}
