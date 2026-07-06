"use client";

import { useCallback, useRef, useState } from "react";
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

  // Remember the last request so "Regenerate with direction" can re-run it.
  const lastRequest = useRef<{ urls: string[]; goal: string; forcedType?: ViewType } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (body: { urls: string[]; goal: string; forcedType?: ViewType; direction?: string }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPhase("running");
    setError(null);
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
          case "done":
            setSpec(event.spec);
            setMeta({ provider: event.provider, model: event.model, usage: event.usage });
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

  const busy = phase === "running";

  return (
    <main className="mx-auto max-w-content px-5 pb-24">
      {/* Hero */}
      <header className="aurora relative -mx-5 mb-8 px-5 pb-2 pt-14 md:pt-20">
        <div className="mx-auto max-w-content">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-hairline px-3 py-1 text-xs text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            open homage to the GenTabs concept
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

      <div className="grid gap-8 lg:grid-cols-[minmax(0,380px)_1fr]">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <InputPanel onSubmit={handleSubmit} busy={busy} />
        </div>

        <div className="min-w-0">
          {phase === "idle" && <EmptyState />}
          {phase === "running" && <Progress sources={sources} stage={stage} />}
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
          . Clean-room exploration inspired by the public description of GenTabs in Google Labs&apos; Disco. MIT licensed.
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
        Pick a demo on the left, or paste your own links and describe what you want. Facts stay
        attributed to their source — hover any chip to see where it came from.
      </p>
    </div>
  );
}
