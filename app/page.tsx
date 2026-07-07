"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GenerateInput, InputPanel } from "@/components/InputPanel";
import { Progress, SourceState, Stage } from "@/components/Progress";
import { GenerationMeta, ResultView } from "@/components/ResultView";
import { generateStream } from "@/lib/stream";
import { LayoutSpec, ViewType } from "@/lib/schema";

type Phase = "idle" | "running" | "done" | "error";

export default function Home() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [sources, setSources] = useState<SourceState[]>([]);
  const [stage, setStage] = useState<Stage | null>(null);
  const [spec, setSpec] = useState<LayoutSpec | null>(null);
  const [meta, setMeta] = useState<GenerationMeta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Collapse the input panel once a view exists so the result gets full width.
  const [panelOpen, setPanelOpen] = useState(true);

  // Remember the last request so "Regenerate with direction" can re-run it.
  const lastRequest = useRef<{ urls: string[]; goal: string; forcedType?: ViewType } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (body: { urls: string[]; goal: string; forcedType?: ViewType; direction?: string }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("running");
    setError(null);
    setNotice(null);
    setStage(null);
    setSources([]);

    try {
      for await (const event of generateStream(body, controller.signal)) {
        switch (event.type) {
          case "source_status":
            setSources((prev) => {
              const next = [...prev];
              const existing = next.findIndex((s) => s.index === event.index);
              const entry: SourceState = {
                index: event.index,
                url: event.url,
                state: event.state,
                title: "title" in event ? event.title : undefined,
                error: "error" in event ? event.error : undefined,
              };
              if (existing >= 0) next[existing] = { ...next[existing], ...entry };
              else next.push(entry);
              return next.sort((a, b) => a.index - b.index);
            });
            break;
          case "stage":
            setStage(event.stage);
            break;
          case "notice":
            setNotice(event.message);
            break;
          case "done":
            setSpec(event.spec);
            setMeta({ provider: event.provider, model: event.model, usage: event.usage });
            setNotice(null);
            setPhase("done");
            break;
          case "error":
            setError(event.message);
            setPhase("error");
            break;
        }
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError((e as Error).message);
        setPhase("error");
      }
    }
  }, []);

  const handleSubmit = (input: GenerateInput) => {
    lastRequest.current = input;
    run(input);
  };

  const handleRegenerate = (direction: string) => {
    if (!lastRequest.current) return;
    run({ ...lastRequest.current, direction });
  };

  // Auto-collapse the panel when a result lands; the user can reopen to edit.
  useEffect(() => {
    if (phase === "done") setPanelOpen(false);
  }, [phase]);

  const busy = phase === "running";

  return (
    <main className="mx-auto max-w-[84rem] px-5 pb-24">
      {/* Hero */}
      <header className="aurora relative -mx-5 mb-8 px-5 pb-2 pt-14 md:pt-20">
        <div className="mx-auto max-w-[84rem]">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-1 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            links + a goal → one interactive view
          </div>
          <h1 className="max-w-2xl font-display text-4xl font-bold leading-[1.05] tracking-tight md:text-6xl">
            Turn a few links into <span className="text-accent">one custom view.</span>
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            Paste 3–5 URLs and a goal. An LLM reads them and builds a single interactive view —
            comparison table, itinerary, study guide, or summary board.
          </p>
        </div>
      </header>

      <div className={panelOpen ? "grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)]" : ""}>
        {panelOpen ? (
          <div className="lg:sticky lg:top-6 lg:self-start">
            {spec && (
              <div className="mb-2 flex justify-end">
                <button
                  onClick={() => setPanelOpen(false)}
                  className="rounded-lg px-2 py-1 text-xs text-muted transition-colors hover:text-accent"
                >
                  Hide panel →
                </button>
              </div>
            )}
            <InputPanel onSubmit={handleSubmit} busy={busy} />
          </div>
        ) : (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setPanelOpen(true)}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-hairline px-3 py-1.5 text-sm text-ink-100 transition-colors hover:border-accent/40 hover:text-accent"
            >
              ✎ Edit sources &amp; goal
            </button>
            {lastRequest.current?.goal && (
              <span className="min-w-0 truncate text-sm text-faint">&ldquo;{lastRequest.current.goal}&rdquo;</span>
            )}
          </div>
        )}

        <div className="min-w-0">
          {phase === "idle" && <EmptyState />}
          {phase === "running" && <Progress sources={sources} stage={stage} notice={notice} />}
          {phase === "error" && (
            <div className="animate-fade-up rounded-2xl border border-amber-500/30 bg-amber-500/5 p-6">
              <p className="font-medium text-amber-400">Something went wrong</p>
              <p className="mt-1 text-sm text-muted">{error}</p>
            </div>
          )}
          {(phase === "done" || (busy && spec)) && spec && (
            <ResultView spec={spec} meta={meta} onRegenerate={handleRegenerate} busy={busy} />
          )}
        </div>
      </div>

      <footer className="mt-24 border-t border-hairline pt-6 text-sm text-faint">
        <p>
          Built by{" "}
          <a href="https://trentonliebman.com" target="_blank" rel="noopener noreferrer" className="text-accent hover:underline">
            Trenton Liebman
          </a>
          . Open source, MIT licensed.
        </p>
      </footer>
    </main>
  );
}

function EmptyState() {
  return (
    <div className="animate-fade-up rounded-2xl border border-dashed border-hairline p-10 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent-soft text-accent">
        ▦
      </div>
      <h2 className="font-display text-lg font-semibold">Your view appears here</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
        Pick a demo, or paste your own links and describe what you want. Facts stay
        attributed to their source — hover any chip to see where it came from.
      </p>
    </div>
  );
}
