import { useEffect, useRef } from "react";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import { CONFIG } from "../config";

setWorkerUrl(workerUrl);

export default function LocationMap({ onReady, onFailure }) {
  const container = useRef(null);
  useEffect(() => {
    let map;
    let observer;
    let disposed = false;
    let ready = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      if (!ready && !disposed) {
        controller.abort();
        onFailure();
      }
    }, 15000);
    const store = CONFIG.stores[0];
    async function start() {
      try {
        const response = await fetch(
          "https://tiles.openfreemap.org/styles/positron",
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Map unavailable");
        const style = await response.json();
        if (disposed) return;
        style.layers = style.layers.filter((layer) => layer.id !== "building");
        for (const layer of style.layers) {
          const paint = (layer.paint ||= {});
          if (layer.type === "background")
            paint["background-color"] = "#f7f7f7";
          if (layer.type === "fill")
            paint["fill-color"] = /water/.test(layer.id)
              ? "#e8e8e8"
              : "#f2f2f2";
          if (layer.type === "line")
            paint["line-color"] = /rail/.test(layer.id)
              ? "#c9c9c9"
              : /water/.test(layer.id)
                ? "#e0e0e0"
                : "#dedede";
          if (layer.type === "symbol") {
            paint["text-color"] = "#777777";
            paint["text-halo-color"] = "#ffffff";
            if (/poi|housenumber|shield/.test(layer.id))
              layer.layout = { ...layer.layout, visibility: "none" };
          }
        }
        const firstLabel = style.layers.findIndex(
          (layer) => layer.type === "symbol",
        );
        style.layers.splice(Math.max(0, firstLabel), 0, {
          id: "laaba-buildings",
          type: "fill-extrusion",
          source: "openmaptiles",
          "source-layer": "building",
          minzoom: 14,
          paint: {
            "fill-extrusion-color": "#e0e0e0",
            "fill-extrusion-height": ["coalesce", ["get", "render_height"], 8],
            "fill-extrusion-base": [
              "coalesce",
              ["get", "render_min_height"],
              0,
            ],
            "fill-extrusion-opacity": 0.95,
          },
        });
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
        map.on("error", (event) => {
          if (!ready && event.error?.message?.includes("WebGL")) onFailure();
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
      controller.abort();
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
