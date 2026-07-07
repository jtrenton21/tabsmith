"use client";

import { StreamEvent } from "@/lib/events";

export interface SourceState {
  index: number;
  url: string;
  state: "fetching" | "ok" | "failed";
  title?: string;
  error?: string;
}

export type Stage = Extract<StreamEvent, { type: "stage" }>["stage"];

const STAGE_LABEL: Record<Stage, string> = {
  reading: "Reading your sources…",
  choosing: "Choosing the best layout…",
  building: "Building your view…",
  validating: "Checking the result…",
  repairing: "Fixing up the layout…",
};

export function Progress({
  sources,
  stage,
  notice,
}: {
  sources: SourceState[];
  stage: Stage | null;
  notice?: string | null;
}) {
  return (
    <div className="animate-fade-up rounded-2xl border border-hairline bg-ink-900/60 p-6" aria-live="polite">
      <div className="mb-4 flex items-center gap-2.5">
        <Spinner />
        <span className="font-medium">{stage ? STAGE_LABEL[stage] : "Getting started…"}</span>
      </div>

      {notice && (
        <p className="mb-4 rounded-lg border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-sm text-amber-400/90">
          {notice}
        </p>
      )}

      <ul className="space-y-2">
        {sources.map((s) => (
          <li key={s.index} className="flex items-center gap-3 text-sm">
            <StatusDot state={s.state} />
            <span className="truncate text-muted">
              {s.title || prettyUrl(s.url)}
            </span>
            {s.state === "failed" && <span className="text-xs text-amber-400/80">· {s.error}</span>}
          </li>
        ))}
      </ul>

      {(stage === "building" || stage === "choosing" || stage === "validating" || stage === "repairing") && (
        <div className="mt-5 space-y-2" aria-hidden>
          <div className="h-3 w-1/3 rounded skeleton animate-shimmer" />
          <div className="h-24 w-full rounded-lg skeleton animate-shimmer" />
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-accent/30 border-t-accent" />
  );
}

function StatusDot({ state }: { state: SourceState["state"] }) {
  if (state === "ok") return <span className="text-accent">✓</span>;
  if (state === "failed") return <span className="text-amber-400">!</span>;
  return <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-faint border-t-muted" />;
}

function prettyUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") + u.pathname;
  } catch {
    return url;
  }
}
