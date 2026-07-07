import { NextRequest } from "next/server";
import { budgetSources, ExtractedSource, extractUrl } from "@/lib/extract";
import { StreamEvent } from "@/lib/events";
import { classifyProviderError, GenerateRequest, GenerateResult, getProvider, LlmProvider } from "@/lib/llm";
import { buildRepairPrompt, buildSystemPrompt, buildUserPrompt } from "@/lib/prompt";
import { layoutJsonSchema, parseLayoutSpec, VIEW_TYPES, ViewType } from "@/lib/schema";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_ATTEMPTS = 3;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Call the provider, retrying transient failures (overloaded / rate-limit /
 * 5xx) with exponential backoff. `notify` streams a heads-up before each wait
 * so the UI never looks frozen. Throws the classified error if all attempts
 * fail or the error isn't retryable.
 */
async function generateWithRetry(
  provider: LlmProvider,
  req: GenerateRequest,
  notify: (message: string) => void,
): Promise<GenerateResult> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await provider.generate(req);
    } catch (e) {
      lastError = e;
      const { retryable, message } = classifyProviderError(e);
      if (!retryable || attempt === MAX_ATTEMPTS) throw e;
      const waitMs = 800 * 2 ** (attempt - 1) + Math.floor(Math.random() * 400);
      notify(`${message} Retrying (${attempt + 1}/${MAX_ATTEMPTS})…`);
      await sleep(waitMs);
    }
  }
  throw lastError;
}

interface Body {
  urls?: unknown;
  goal?: unknown;
  forcedType?: unknown;
  direction?: unknown;
}

export async function POST(req: NextRequest) {
  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json400("Invalid request body.");
  }

  const urls = Array.isArray(body.urls)
    ? body.urls.filter((u): u is string => typeof u === "string" && u.trim().length > 0).map((u) => u.trim())
    : [];
  const goal = typeof body.goal === "string" ? body.goal.trim() : "";
  const forcedType =
    typeof body.forcedType === "string" && (VIEW_TYPES as readonly string[]).includes(body.forcedType)
      ? (body.forcedType as ViewType)
      : undefined;
  const direction = typeof body.direction === "string" ? body.direction.trim() : undefined;

  if (urls.length < 1) return json400("Add at least one URL.");
  if (urls.length > 5) return json400("Please use 5 URLs or fewer.");
  if (!goal) return json400("Describe what you want to make.");

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: StreamEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      try {
        // 1. Fetch + extract each URL, streaming per-source status.
        send({ type: "stage", stage: "reading" });
        const sources: ExtractedSource[] = [];
        for (let i = 0; i < urls.length; i++) {
          send({ type: "source_status", index: i, url: urls[i], state: "fetching" });
          const extracted = await extractUrl(urls[i], i);
          sources.push(extracted);
          send(
            extracted.ok
              ? { type: "source_status", index: i, url: urls[i], state: "ok", title: extracted.title }
              : { type: "source_status", index: i, url: urls[i], state: "failed", error: extracted.error },
          );
        }

        if (!sources.some((s) => s.ok)) {
          send({ type: "error", message: "None of the URLs could be read. Check the links and try again." });
          controller.close();
          return;
        }

        // 2. Generate the layout spec (with one repair round-trip).
        send({ type: "stage", stage: forcedType ? "building" : "choosing" });
        const provider = getProvider();
        const budgeted = budgetSources(sources);
        const system = buildSystemPrompt(forcedType);
        const jsonSchema = layoutJsonSchema(forcedType);

        let chars = 0;
        const onDelta = (t: string) => {
          chars += t.length;
          send({ type: "progress", chars });
        };
        const notify = (message: string) => send({ type: "notice", message });

        send({ type: "stage", stage: "building" });
        const first = await generateWithRetry(
          provider,
          {
            system,
            user: buildUserPrompt({ goal, sources: budgeted, forcedType, direction }),
            jsonSchema,
            onDelta,
          },
          notify,
        );

        send({ type: "stage", stage: "validating" });
        let parsed = parseLayoutSpec(first.text);
        let usage = first.usage;

        if (!parsed.ok) {
          // One automatic repair attempt, then a friendly error.
          send({ type: "stage", stage: "repairing" });
          const repair = await generateWithRetry(
            provider,
            {
              system,
              user: buildRepairPrompt(first.text, parsed.error || "unknown"),
              jsonSchema,
              onDelta,
            },
            notify,
          );
          usage = {
            inputTokens: usage.inputTokens + repair.usage.inputTokens,
            outputTokens: usage.outputTokens + repair.usage.outputTokens,
          };
          parsed = parseLayoutSpec(repair.text);
        }

        if (!parsed.ok || !parsed.spec) {
          send({
            type: "error",
            message: "The model returned a layout we couldn't validate. Try rephrasing your goal.",
          });
          controller.close();
          return;
        }

        // Backfill sources from what we actually fetched so attribution chips
        // always use the original fetched URLs/titles rather than model-authored links.
        const spec = parsed.spec;
        spec.sources = sources.map((s) => ({ index: s.index, url: s.url, title: s.title }));

        send({
          type: "done",
          spec,
          provider: provider.name,
          model: provider.model,
          usage,
          forcedType,
        });
        controller.close();
      } catch (e) {
        send({ type: "error", message: classifyProviderError(e).message });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-cache, no-transform",
    },
  });
}

function json400(message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: { "content-type": "application/json" },
  });
}
