# tabsmith

**Turn 3–5 URLs and a goal into one custom, interactive view.** Paste some links,
say what you want — "compare these laptops," "plan a trip from these," "make a study
guide" — and an LLM reads the pages and builds a single tailored view: a comparison
table, an itinerary, a study guide, or a summary board. Every fact stays attributed
to the source it came from.

> _Demo GIF goes here_ — **⚑ Trenton: record a 10–15s screen capture** of loading the
> "Compare national parks" preset → watching the sources stream in → the table filling
> in → hovering a source chip → clicking **Export HTML**. Drop it at
> `docs/demo.gif` and reference it here.

![tabsmith demo](docs/demo.gif)

---

## Why I built this

I shipped the GenTabs concept at Google Labs — the idea that a set of links plus an
intent can become a purpose-built interface instead of ten browser tabs. This is an
open, clean-room exploration of that idea, built entirely on my own time and hardware
from the **public** description of Disco/GenTabs on `labs.google` — no internal
details, no Google code, no Google branding. It's the concept I care about, rebuilt in
the open so I can point at it: _here's how I think about human–AI interfaces, in
runnable form._

The interesting engineering isn't "call an LLM" — it's the **UX around uncertainty**:
streaming progress instead of a blank spinner, per-source failure that degrades
gracefully, source attribution on every fact, a validated structured schema (not
free-form HTML) that a real renderer maps to polished React, and a one-shot repair loop
when the model's first draft doesn't validate.

## How it works

```mermaid
flowchart LR
  U[URLs + goal] --> F[Fetch + Readability extract<br/>timeout · size cap · robots.txt]
  F -->|streamed status| C[Client progress UI]
  F --> P[Prompt builder<br/>+ JSON Schema]
  P --> L[LLM adapter<br/>Anthropic · Gemini]
  L --> V{Zod validate}
  V -->|invalid| R[One repair round-trip] --> V
  V -->|valid| S[Layout spec JSON]
  S --> RENDER[React renderer<br/>table · itinerary · guide · board]
  S --> EXPORT[Export: standalone HTML · Markdown]
```

The LLM never emits HTML. It emits a **layout spec** — validated JSON (`lib/schema.ts`)
— and a typed renderer maps that spec to components. This keeps output safe, testable,
and exportable.

## Quickstart (~2 minutes)

Requires Node 18+ and [pnpm](https://pnpm.io).

```bash
pnpm install
cp .env.example .env.local        # then add ONE provider key
pnpm dev                          # http://localhost:3000
```

In `.env.local`, set `LLM_PROVIDER` and the matching key:

```bash
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=sk-ant-...      # from https://console.anthropic.com/
# — or —
LLM_PROVIDER=gemini
GEMINI_API_KEY=...                # from https://aistudio.google.com/apikey
```

Then open the app and click a demo preset, or paste your own links.

## Provider-agnostic by design

`lib/llm/` defines a small `LlmProvider` interface with two implementations:

- **Anthropic** (`claude-sonnet-5` by default) — uses structured output
  (`output_config.format`) for the layout spec.
- **Gemini** (`gemini-2.5-flash` by default) — uses JSON mode.

Both stream, both validate against the same Zod schema, both share the one-shot repair
loop. Swap providers with a single env var.

## Features

- **Four view types**, auto-selected from your goal (or forced via the Layout dropdown):
  comparison table (sortable + filterable), itinerary (checkable items), study guide
  (sections + flip flashcards), summary board (cards).
- **Streaming progress** — per-URL fetch status, then "Choosing layout… / Building…".
  Never a blank spinner.
- **Source attribution** — hover/click any chip to jump to the URL a fact came from.
- **Graceful per-URL failure** — one dead link doesn't sink the whole request.
- **Regenerate with direction** — steer the result ("more detail on price," "shorter").
- **Export** — download a self-contained static HTML file, or copy as Markdown.
- **Accessible & responsive** — keyboard-navigable, honors `prefers-reduced-motion`,
  works down to 360px.
- **Cost guard** — extracted content is capped to a shared token budget; a dev footer
  shows token usage.

## Scripts

| Command | Does |
| --- | --- |
| `pnpm dev` | Run the dev server |
| `pnpm build` | Production build |
| `pnpm test` | Unit tests (schema validation + export mapping) |
| `pnpm typecheck` | `tsc --noEmit` |

## Architecture

```
app/
  page.tsx            Client orchestration: reads the NDJSON stream, drives phases
  api/generate/       Streaming route: fetch → extract → generate → validate → repair
components/            InputPanel, Progress, ResultView, renderers/, SourceChip
lib/
  schema.ts           Zod layout spec + JSON Schema + parse/repair helpers
  llm/                Provider-agnostic adapter (anthropic.ts, gemini.ts)
  extract.ts          Fetch + Readability extraction, robots.txt, byte/timeout caps
  prompt.ts           System/user/repair prompt construction
  export.ts           Layout spec → standalone HTML / Markdown
  events.ts, stream.ts, presets.ts
tests/                Vitest unit tests
```

## Roadmap (out of scope for v0.1)

- Auth & saved history
- More view types (map, kanban, gallery)
- Browser extension ("tabsmith these open tabs")
- Multi-turn refinement / chat
- Caching of extracted content

## IP & privacy

Clean-room: built from public information only, no Google IP or branding. URLs are
fetched server-side, `robots.txt` is respected, and no scraping workarounds are used.
There's no database — everything lives in memory and client state; the HTML export is
the persistence layer.

## License

[MIT](./LICENSE) · Built by [Trenton Liebman](https://trentonliebman.com).
