"use client";

import { useMemo, useState } from "react";
import { ComparisonTable, Source } from "@/lib/schema";
import { SourceChip } from "@/components/SourceChip";

type SortDir = "none" | "asc" | "desc";

export function ComparisonTableView({
  table,
  sources,
}: {
  table: ComparisonTable;
  sources: Source[];
}) {
  const [filter, setFilter] = useState("");
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("none");

  const rows = useMemo(() => {
    const q = filter.trim().toLowerCase();
    let filtered = table.attributes;
    if (q) {
      filtered = filtered.filter(
        (attr) =>
          attr.name.toLowerCase().includes(q) ||
          attr.values.some((c) => c.value.toLowerCase().includes(q)),
      );
    }
    if (sortCol !== null && sortDir !== "none") {
      filtered = [...filtered].sort((a, b) => {
        const av = (a.values[sortCol]?.value || "").toLowerCase();
        const bv = (b.values[sortCol]?.value || "").toLowerCase();
        const cmp = av.localeCompare(bv, undefined, { numeric: true });
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return filtered;
  }, [table.attributes, filter, sortCol, sortDir]);

  const toggleSort = (col: number) => {
    if (sortCol !== col) {
      setSortCol(col);
      setSortDir("asc");
    } else {
      setSortDir((d) => (d === "asc" ? "desc" : d === "desc" ? "none" : "asc"));
    }
  };

  return (
    <div className="animate-fade-up">
      <div className="mb-3 flex items-center gap-3">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter rows…"
          aria-label="Filter comparison rows"
          className="w-full max-w-xs rounded-lg border border-hairline bg-ink-900 px-3 py-1.5 text-sm text-ink-100 placeholder:text-faint focus:border-accent/50"
        />
        <span className="text-xs text-faint">
          {rows.length} of {table.attributes.length} attributes
        </span>
      </div>
      <div className="overflow-x-auto rounded-xl border border-hairline">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-ink-850 px-4 py-3 text-left font-medium text-muted" />
              {table.items.map((item, i) => (
                <th key={i} className="bg-ink-850 px-4 py-3 text-left font-medium">
                  <button
                    onClick={() => toggleSort(i)}
                    className="inline-flex items-center gap-1.5 text-left hover:text-accent"
                    aria-label={`Sort by ${item}`}
                  >
                    {item}
                    <SortGlyph active={sortCol === i} dir={sortDir} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((attr, r) => (
              <tr key={r} className="border-t border-hairline transition-colors hover:bg-ink-900/60">
                <th
                  scope="row"
                  className="sticky left-0 z-10 whitespace-nowrap bg-ink-950/95 px-4 py-3 text-left font-semibold text-muted backdrop-blur"
                >
                  {attr.name}
                </th>
                {attr.values.map((cell, c) => (
                  <td key={c} className="px-4 py-3 align-top text-ink-100">
                    {cell.value}
                    <SourceChip sources={sources} index={cell.sourceIndex} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SortGlyph({ active, dir }: { active: boolean; dir: SortDir }) {
  const glyph = !active || dir === "none" ? "↕" : dir === "asc" ? "↑" : "↓";
  return <span className={`text-xs ${active && dir !== "none" ? "text-accent" : "text-faint"}`}>{glyph}</span>;
}
