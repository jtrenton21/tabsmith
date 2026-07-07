"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";

export interface MapPoint {
  key: string;
  dayIndex: number;
  order: number; // 1-based position within its day (matches the list badge)
  lat: number;
  lng: number;
  title: string;
  time?: string | null;
  dayTitle: string;
}

export function ItineraryMap({
  points,
  dayColors,
  active,
  onSelect,
}: {
  points: MapPoint[];
  dayColors: string[];
  active: string | null;
  onSelect: (key: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markersRef = useRef<Record<string, Marker>>({});
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // Build the map once, browser-only (Leaflet touches `window`/DOM).
  useEffect(() => {
    let cancelled = false;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        scrollWheelZoom: false, // avoid hijacking page scroll
        zoomAnimation: !reduced,
        markerZoomAnimation: !reduced,
        attributionControl: true,
      });
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      const bounds: [number, number][] = [];
      for (const p of points) {
        const color = dayColors[p.dayIndex % dayColors.length];
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:999px;background:${color};color:#0A0A0B;font:600 12px/1 var(--font-inter,sans-serif);box-shadow:0 0 0 2px rgba(10,10,11,0.9),0 2px 6px rgba(0,0,0,0.5)">${p.order}</span>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
          popupAnchor: [0, -14],
        });
        const marker = L.marker([p.lat, p.lng], { icon, title: p.title }).addTo(map);
        marker.bindPopup(
          `<strong>${escapeHtml(p.title)}</strong><br><span style="color:#7C8BFF">${escapeHtml(
            p.dayTitle,
          )}</span>${p.time ? ` · ${escapeHtml(p.time)}` : ""}`,
        );
        marker.on("click", () => onSelectRef.current(p.key));
        markersRef.current[p.key] = marker;
        bounds.push([p.lat, p.lng]);
      }

      if (bounds.length === 1) map.setView(bounds[0], 13, { animate: false });
      else if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], animate: false });

      // Grid/flex layouts can mis-measure the container on first paint.
      setTimeout(() => map.invalidateSize(), 60);
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markersRef.current = {};
    };
    // Rebuild when the set of points changes (e.g. a regenerate).
  }, [points, dayColors]);

  // Pan to / open the active marker when selection changes.
  useEffect(() => {
    if (!active) return;
    const map = mapRef.current;
    const marker = markersRef.current[active];
    if (!map || !marker) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    map.setView(marker.getLatLng(), Math.max(map.getZoom(), 12), { animate: !reduced });
    marker.openPopup();
  }, [active]);

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label="Map of itinerary locations"
      className="h-[360px] w-full overflow-hidden rounded-xl border border-hairline md:h-[440px]"
    />
  );
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
