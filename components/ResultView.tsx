"use client";

import { useState } from "react";
import { LayoutSpec, VIEW_TYPE_LABELS } from "@/lib/schema";
import { specToHtml, specToMarkdown } from "@/lib/export";
import { normalizeHttpUrl } from "@/lib/url";
import { ComparisonTableView } from "./renderers/ComparisonTableView";
import { ItineraryView } from "./renderers/ItineraryView";
import { StudyGuideView } from "./renderers/StudyGuideView";
import { SummaryBoardView } from "./renderers/SummaryBoardView";

export interface GenerationMeta {
  provider: string;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
}

export function ResultView({
  spec,
  meta,
  onRegenerate,
  busy,
}: {
  spec: LayoutSpec;
  meta: GenerationMeta | null;
  onRegenerate: (direction: string) => void;
  busy: boolean;
}) {
  const [direction, setDirection] = useState("");
  const [copied, setCopied] = useState(false);

  const copyMarkdown = async () => {
    await navigator.clipboard.writeText(specToMarkdown(spec));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const downloadHtml = () => {
    const blob = new Blob([specToHtml(spec)], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug(spec.title)}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitDirection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!direction.trim() || busy) return;
    onRegenerate(direction.trim());
    setDirection("");
  };

  return (
    <section className="animate-fade-up">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <span className="mb-1 inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-[0.72rem] font-medium text-accent">
            {VIEW_TYPE_LABELS[spec.viewType]}
          </span>
          <h2 className="font-display text-2xl font-semibold tracking-tight md:text-3xl">{spec.title}</h2>
          {spec.intro && <p className="mt-1 max-w-2xl text-muted">{spec.intro}</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={copyMarkdown}
            className="rounded-lg border border-hairline px-3 py-1.5 text-sm text-ink-100 transition-colors hover:border-accent/40 hover:text-accent"
          >
            {copied ? "Copied ✓" : "Copy as Markdown"}
          </button>
          <button
            onClick={downloadHtml}
            className="rounded-lg border border-hairline px-3 py-1.5 text-sm text-ink-100 transition-colors hover:border-accent/40 hover:text-accent"
          >
            Export HTML
          </button>
        </div>
      </header>

      {spec.viewType === "comparison_table" && spec.comparisonTable && (
        <ComparisonTableView table={spec.comparisonTable} sources={spec.sources} />
      )}
      {spec.viewType === "itinerary" && spec.itinerary && (
        <ItineraryView itinerary={spec.itinerary} sources={spec.sources} />
      )}
      {spec.viewType === "study_guide" && spec.studyGuide && (
        <StudyGuideView guide={spec.studyGuide} sources={spec.sources} />
      )}
      {spec.viewType === "summary_board" && spec.summaryBoard && (
        <SummaryBoardView board={spec.summaryBoard} sources={spec.sources} />
      )}

      {/* Sources list */}
      {spec.sources.length > 0 && (
        <div className="mt-6 border-t border-hairline pt-4">
          <h3 className="mb-2 text-xs uppercase tracking-wide text-faint">Sources</h3>
          <ol className="space-y-1 text-sm">
            {spec.sources.map((s) => (
              <li key={s.index} className="flex gap-2 text-muted">
                <span className="text-accent">{s.index + 1}.</span>
                  {normalizeHttpUrl(s.url) ? (
                    <a href={normalizeHttpUrl(s.url)!} target="_blank" rel="noopener noreferrer" className="truncate hover:text-accent">
                      {s.title}
                    </a>
                  ) : (
                    <span className="truncate">{s.title}</span>
                  )}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Regenerate with direction (steering) */}
      <form onSubmit={submitDirection} className="mt-6 flex gap-2">
        <input
          value={direction}
          onChange={(e) => setDirection(e.target.value)}
          placeholder="Regenerate with direction — e.g. 'more detail on price', 'shorter', 'add a column for cost'"
          aria-label="Regenerate with direction"
          disabled={busy}
          className="flex-1 rounded-lg border border-hairline bg-ink-900 px-3.5 py-2 text-sm text-ink-100 placeholder:text-faint focus:border-accent/50 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={busy || !direction.trim()}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-ink-950 transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {busy ? "Working…" : "Regenerate"}
        </button>
      </form>

      {meta && (
        <p className="mt-4 text-xs text-faint">
          {meta.provider} · {meta.model} · ~{meta.usage.inputTokens.toLocaleString()} in /{" "}
          {meta.usage.outputTokens.toLocaleString()} out tokens
        </p>
      )}
    </section>
  );
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "tabsmith";
}
