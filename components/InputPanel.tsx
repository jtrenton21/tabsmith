"use client";

import { useState } from "react";
import { PRESETS } from "@/lib/presets";
import { VIEW_TYPE_LABELS, VIEW_TYPES, ViewType } from "@/lib/schema";

export interface GenerateInput {
  urls: string[];
  goal: string;
  forcedType?: ViewType;
}

const MAX_URLS = 5;

export function InputPanel({
  onSubmit,
  busy,
}: {
  onSubmit: (input: GenerateInput) => void;
  busy: boolean;
}) {
  const [urls, setUrls] = useState<string[]>(["", "", ""]);
  const [goal, setGoal] = useState("");
  const [forcedType, setForcedType] = useState<ViewType | "auto">("auto");
  const [error, setError] = useState<string | null>(null);

  const setUrl = (i: number, v: string) => setUrls((u) => u.map((x, idx) => (idx === i ? v : x)));
  const addUrl = () => setUrls((u) => (u.length < MAX_URLS ? [...u, ""] : u));
  const removeUrl = (i: number) => setUrls((u) => u.filter((_, idx) => idx !== i));

  const loadPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id);
    if (!p) return;
    setUrls([...p.urls]);
    setGoal(p.goal);
    setForcedType("auto");
    setError(null);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urls.map((u) => u.trim()).filter(Boolean);
    if (cleaned.length < 1) return setError("Add at least one URL.");
    if (!goal.trim()) return setError("Describe what you want to make.");
    setError(null);
    onSubmit({ urls: cleaned, goal: goal.trim(), forcedType: forcedType === "auto" ? undefined : forcedType });
  };

  return (
    <form onSubmit={submit} className="rounded-2xl border border-hairline bg-ink-900/60 p-5 md:p-6">
      {/* Presets */}
      <div className="mb-5">
        <p className="mb-2 text-xs uppercase tracking-wide text-faint">Try a demo</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => loadPreset(p.id)}
              disabled={busy}
              className="rounded-full border border-hairline px-3 py-1.5 text-sm text-muted transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* URLs */}
      <label className="mb-2 block text-sm font-medium">Source URLs <span className="text-faint">(1–5)</span></label>
      <div className="space-y-2">
        {urls.map((url, i) => (
          <div key={i} className="flex gap-2">
            <input
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(i, e.target.value)}
              placeholder="https://…"
              aria-label={`Source URL ${i + 1}`}
              disabled={busy}
              className="flex-1 rounded-lg border border-hairline bg-ink-950 px-3.5 py-2 text-sm text-ink-100 placeholder:text-faint focus:border-accent/50 disabled:opacity-50"
            />
            {urls.length > 1 && (
              <button
                type="button"
                onClick={() => removeUrl(i)}
                disabled={busy}
                aria-label={`Remove URL ${i + 1}`}
                className="rounded-lg border border-hairline px-3 text-muted transition-colors hover:border-amber-400/40 hover:text-amber-400 disabled:opacity-50"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
      {urls.length < MAX_URLS && (
        <button
          type="button"
          onClick={addUrl}
          disabled={busy}
          className="mt-2 text-sm text-accent hover:underline disabled:opacity-50"
        >
          + Add URL
        </button>
      )}

      {/* Goal */}
      <label htmlFor="goal" className="mb-2 mt-5 block text-sm font-medium">
        What do you want to make?
      </label>
      <textarea
        id="goal"
        value={goal}
        onChange={(e) => setGoal(e.target.value)}
        rows={2}
        placeholder="e.g. Compare these laptops on price and battery life"
        disabled={busy}
        className="w-full resize-none rounded-lg border border-hairline bg-ink-950 px-3.5 py-2.5 text-sm text-ink-100 placeholder:text-faint focus:border-accent/50 disabled:opacity-50"
      />

      {/* View type override */}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <label htmlFor="viewType" className="text-sm text-muted">
          Layout
        </label>
        <select
          id="viewType"
          value={forcedType}
          onChange={(e) => setForcedType(e.target.value as ViewType | "auto")}
          disabled={busy}
          className="rounded-lg border border-hairline bg-ink-950 px-3 py-1.5 text-sm text-ink-100 focus:border-accent/50 disabled:opacity-50"
        >
          <option value="auto">Auto (let tabsmith choose)</option>
          {VIEW_TYPES.map((t) => (
            <option key={t} value={t}>
              {VIEW_TYPE_LABELS[t]}
            </option>
          ))}
        </select>
      </div>

      {error && <p className="mt-4 text-sm text-amber-400">{error}</p>}

      <button
        type="submit"
        disabled={busy}
        className="mt-5 w-full rounded-lg bg-accent py-2.5 font-medium text-ink-950 transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {busy ? "Building…" : "Build my view"}
      </button>
    </form>
  );
}
