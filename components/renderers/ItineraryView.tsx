"use client";

import { useState } from "react";
import { Itinerary, Source } from "@/lib/schema";
import { SourceChip } from "@/components/SourceChip";

export function ItineraryView({ itinerary, sources }: { itinerary: Itinerary; sources: Source[] }) {
  // Interactive: check off items. Keyed by "day-item" position.
  const [done, setDone] = useState<Record<string, boolean>>({});
  const toggle = (key: string) => setDone((d) => ({ ...d, [key]: !d[key] }));

  return (
    <div className="grid gap-4 animate-fade-up md:grid-cols-2">
      {itinerary.days.map((day, di) => (
        <section key={di} className="rounded-xl border border-hairline bg-ink-900 p-5">
          <h3 className="mb-3 font-display text-lg font-semibold">{day.title}</h3>
          <ul className="space-y-1">
            {day.items.map((item, ii) => {
              const key = `${di}-${ii}`;
              const checked = !!done[key];
              return (
                <li key={ii} className="border-b border-hairline/60 py-2 last:border-0">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggle(key)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[#7C8BFF]"
                      aria-label={`Mark "${item.title}" done`}
                    />
                    <span className={checked ? "text-faint line-through" : ""}>
                      {item.time && <span className="mr-2 font-medium text-accent">{item.time}</span>}
                      <span className="font-medium">{item.title}</span>
                      {item.detail && <span className="mt-0.5 block text-sm text-muted">{item.detail}</span>}
                      <SourceChip sources={sources} index={item.sourceIndex} />
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
