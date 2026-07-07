"use client";

import { useMemo, useState } from "react";
import { Itinerary, Source } from "@/lib/schema";
import { SourceChip } from "@/components/SourceChip";
import { ItineraryMap, MapPoint } from "./ItineraryMap";

// Distinct, saturated hues that stay legible as dark text on a colored marker.
const DAY_COLORS = ["#7C8BFF", "#4FD1C5", "#F6AD55", "#F687B3", "#68D391", "#B794F4"];

const isCoord = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const validPoint = (lat?: number | null, lng?: number | null) =>
  isCoord(lat) && isCoord(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

export function ItineraryView({ itinerary, sources }: { itinerary: Itinerary; sources: Source[] }) {
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [active, setActive] = useState<string | null>(null);
  const toggle = (key: string) => setDone((d) => ({ ...d, [key]: !d[key] }));

  // Flatten place-bearing items into map points; `order` matches the list badge.
  const points = useMemo<MapPoint[]>(() => {
    const pts: MapPoint[] = [];
    itinerary.days.forEach((day, di) =>
      day.items.forEach((item, ii) => {
        if (validPoint(item.lat, item.lng)) {
          pts.push({
            key: `${di}-${ii}`,
            dayIndex: di,
            order: ii + 1,
            lat: item.lat as number,
            lng: item.lng as number,
            title: item.title,
            time: item.time,
            dayTitle: day.title,
          });
        }
      }),
    );
    return pts;
  }, [itinerary]);

  const selectFromMap = (key: string) => {
    setActive(key);
    document.getElementById(`itin-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="animate-fade-up space-y-5">
      {points.length > 0 && (
        <div>
          <ItineraryMap points={points} dayColors={DAY_COLORS} active={active} onSelect={selectFromMap} />
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {itinerary.days.map((day, di) => (
              <span key={di} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: DAY_COLORS[di % DAY_COLORS.length] }} />
                {day.title}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {itinerary.days.map((day, di) => (
          <section key={di} className="rounded-xl border border-hairline bg-ink-900 p-5">
            <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: DAY_COLORS[di % DAY_COLORS.length] }} />
              {day.title}
            </h3>
            <ul className="space-y-1">
              {day.items.map((item, ii) => {
                const key = `${di}-${ii}`;
                const checked = !!done[key];
                const hasPlace = validPoint(item.lat, item.lng);
                const isActive = active === key;
                return (
                  <li
                    id={`itin-${key}`}
                    key={ii}
                    className={`rounded-lg border-b border-hairline/60 py-2 pl-1 pr-1 transition-colors last:border-0 ${
                      isActive ? "bg-accent-soft" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(key)}
                        className="mt-1 h-4 w-4 shrink-0 accent-[#7C8BFF]"
                        aria-label={`Mark "${item.title}" done`}
                      />
                      {hasPlace ? (
                        <button
                          onClick={() => setActive(key)}
                          aria-label={`Show "${item.title}" on the map`}
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[0.7rem] font-semibold text-ink-950 transition-transform hover:scale-110"
                          style={{ background: DAY_COLORS[di % DAY_COLORS.length] }}
                        >
                          {ii + 1}
                        </button>
                      ) : (
                        <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-faint" aria-hidden />
                      )}
                      <span className={checked ? "text-faint line-through" : ""}>
                        {item.time && <span className="mr-2 font-medium text-accent">{item.time}</span>}
                        <span className="font-medium">{item.title}</span>
                        {item.detail && <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>}
                        <SourceChip sources={sources} index={item.sourceIndex} />
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
