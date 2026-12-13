import { useEffect, useRef } from "react";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import mapStyle from "../data/gampaha-map-style.json";
import { CONFIG } from "../config";

setWorkerUrl(workerUrl);

export default function LocationMap({ onReady, onFailure }) {
  const container = useRef(null);
  useEffect(() => {
    let map;
    let observer;
    let disposed = false;
    let ready = false;
    const timer = setTimeout(() => {
      if (!ready && !disposed) {
        onFailure();
      }
    }, 8000);
    const store = CONFIG.stores[0];
    async function start() {
      try {
        const style = JSON.parse(JSON.stringify(mapStyle));
        if (disposed) return;
        map = new Map({
          container: container.current,
          style,
          center: [store.longitude, store.latitude],
          zoom: window.innerWidth < 700 ? 15.7 : 16.15,
          pitch: 54,
          bearing: -24,
          attributionControl: { compact: true },
          scrollZoom: false,
          cooperativeGestures: true,
          canvasContextAttributes: { antialias: true },
        });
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
        map.once("load", () => {
          ready = true;
          clearTimeout(timer);
          if (!disposed) onReady();
        });
        map.on("error", () => {
          // A failed tile source can still emit "load" with an empty map.
          // Keep the fallback path instead of replacing the preview with it.
          if (!ready && !disposed) onFailure();
        });
        observer = new ResizeObserver(() => map?.resize());
        observer.observe(container.current);
      } catch {
        if (!disposed) onFailure();
      }
    }
    start();
    return () => {
      disposed = true;
      clearTimeout(timer);
      observer?.disconnect();
      map?.remove();
    };
  }, [onReady, onFailure]);
  return (
    <div
      ref={container}
      className="atlas-map-canvas"
      aria-label="3D map of Laaba Phones in Gampaha"
    />
  );
}
