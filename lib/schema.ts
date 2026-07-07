import { z } from "zod";

/**
 * The layout spec is the contract between the LLM and the renderer.
 *
 * We keep ONE unified object shape (no `anyOf` at the API-schema level) so the
 * same schema works across both the Anthropic and Gemini structured-output
 * implementations. The model sets `viewType` and fills exactly one of the
 * per-type payload fields; a Zod `superRefine` enforces that invariant after
 * parsing, and drives the one-shot repair round-trip on failure.
 */

export const VIEW_TYPES = [
  "comparison_table",
  "itinerary",
  "study_guide",
  "summary_board",
] as const;

export type ViewType = (typeof VIEW_TYPES)[number];

export const VIEW_TYPE_LABELS: Record<ViewType, string> = {
  comparison_table: "Comparison table",
  itinerary: "Itinerary",
  study_guide: "Study guide",
  summary_board: "Summary board",
};

// A source is one of the input URLs. `sourceIndex` fields elsewhere point at
// `sources[i]` so the UI can render attribution chips.
export const SourceSchema = z.object({
  index: z.number().int().nonnegative(),
  url: z.string(),
  title: z.string(),
});
export type Source = z.infer<typeof SourceSchema>;

const sourceIndex = z.number().int().nonnegative().nullable().optional();

// --- comparison_table ---
export const CellSchema = z.object({
  value: z.string(),
  sourceIndex,
});
export type Cell = z.infer<typeof CellSchema>;

export const ComparisonTableSchema = z.object({
  // Column headers — the things being compared (often one per URL).
  items: z.array(z.string()).min(1),
  // Each attribute is a row; `values` aligns positionally with `items`.
  attributes: z
    .array(
      z.object({
        name: z.string(),
        values: z.array(CellSchema).min(1),
      }),
    )
    .min(1),
});
export type ComparisonTable = z.infer<typeof ComparisonTableSchema>;

// --- itinerary ---
export const ItineraryItemSchema = z.object({
  time: z.string().nullable().optional(),
  title: z.string(),
  detail: z.string().nullable().optional(),
  // Approximate coordinates of the place, when it has a physical location.
  // Null/absent for non-place items (e.g. "free afternoon"). Validity is
  // range-checked in the renderer before a marker is drawn.
  lat: z.number().nullable().optional(),
  lng: z.number().nullable().optional(),
  sourceIndex,
});
export type ItineraryItem = z.infer<typeof ItineraryItemSchema>;
export const ItinerarySchema = z.object({
  days: z
    .array(
      z.object({
        title: z.string(),
        items: z.array(ItineraryItemSchema).min(1),
      }),
    )
    .min(1),
});
export type Itinerary = z.infer<typeof ItinerarySchema>;

// --- study_guide ---
export const StudyGuideSchema = z.object({
  sections: z
    .array(
      z.object({
        heading: z.string(),
        points: z
          .array(z.object({ text: z.string(), sourceIndex }))
          .min(1),
      }),
    )
    .min(1),
  flashcards: z
    .array(z.object({ front: z.string(), back: z.string(), sourceIndex }))
    .default([]),
});
export type StudyGuide = z.infer<typeof StudyGuideSchema>;

// --- summary_board ---
export const SummaryBoardSchema = z.object({
  cards: z
    .array(
      z.object({
        title: z.string(),
        body: z.string(),
        tag: z.string().nullable().optional(),
        sourceIndex,
      }),
    )
    .min(1),
});
export type SummaryBoard = z.infer<typeof SummaryBoardSchema>;

// --- unified layout spec ---
export const LayoutSpecSchema = z
  .object({
    viewType: z.enum(VIEW_TYPES),
    title: z.string(),
    intro: z.string().default(""),
    sources: z.array(SourceSchema).default([]),
    comparisonTable: ComparisonTableSchema.nullable().optional(),
    itinerary: ItinerarySchema.nullable().optional(),
    studyGuide: StudyGuideSchema.nullable().optional(),
    summaryBoard: SummaryBoardSchema.nullable().optional(),
  })
  .superRefine((spec, ctx) => {
    const payloadKey = {
      comparison_table: "comparisonTable",
      itinerary: "itinerary",
      study_guide: "studyGuide",
      summary_board: "summaryBoard",
    }[spec.viewType] as keyof typeof spec;
    if (!spec[payloadKey]) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `viewType is "${spec.viewType}" but the "${payloadKey}" payload is missing.`,
        path: [payloadKey],
      });
    }
  });

export type LayoutSpec = z.infer<typeof LayoutSpecSchema>;

/**
 * JSON Schema handed to the provider's structured-output API. Mirrors the Zod
 * shape above. Kept deliberately free of `minLength`/`maxLength`/`anyOf` etc. so
 * it satisfies both Anthropic structured outputs and Gemini responseSchema.
 *
 * When `forcedType` is set (the user overrode the layout), we still emit the
 * full object schema but pin `viewType` to a single enum value.
 */
export function layoutJsonSchema(forcedType?: ViewType): Record<string, unknown> {
  const cell = {
    type: "object",
    properties: {
      value: { type: "string" },
      sourceIndex: { type: ["integer", "null"] },
    },
    required: ["value"],
    additionalProperties: false,
  };

  return {
    type: "object",
    properties: {
      viewType: forcedType
        ? { type: "string", enum: [forcedType] }
        : { type: "string", enum: [...VIEW_TYPES] },
      title: { type: "string" },
      intro: { type: "string" },
      sources: {
        type: "array",
        items: {
          type: "object",
          properties: {
            index: { type: "integer" },
            url: { type: "string" },
            title: { type: "string" },
          },
          required: ["index", "url", "title"],
          additionalProperties: false,
        },
      },
      comparisonTable: {
        type: ["object", "null"],
        properties: {
          items: { type: "array", items: { type: "string" } },
          attributes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                values: { type: "array", items: cell },
              },
              required: ["name", "values"],
              additionalProperties: false,
            },
          },
        },
        required: ["items", "attributes"],
        additionalProperties: false,
      },
      itinerary: {
        type: ["object", "null"],
        properties: {
          days: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                items: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      time: { type: ["string", "null"] },
                      title: { type: "string" },
                      detail: { type: ["string", "null"] },
                      lat: { type: ["number", "null"] },
                      lng: { type: ["number", "null"] },
                      sourceIndex: { type: ["integer", "null"] },
                    },
                    required: ["title"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["title", "items"],
              additionalProperties: false,
            },
          },
        },
        required: ["days"],
        additionalProperties: false,
      },
      studyGuide: {
        type: ["object", "null"],
        properties: {
          sections: {
            type: "array",
            items: {
              type: "object",
              properties: {
                heading: { type: "string" },
                points: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      text: { type: "string" },
                      sourceIndex: { type: ["integer", "null"] },
                    },
                    required: ["text"],
                    additionalProperties: false,
                  },
                },
              },
              required: ["heading", "points"],
              additionalProperties: false,
            },
          },
          flashcards: {
            type: "array",
            items: {
              type: "object",
              properties: {
                front: { type: "string" },
                back: { type: "string" },
                sourceIndex: { type: ["integer", "null"] },
              },
              required: ["front", "back"],
              additionalProperties: false,
            },
          },
        },
        required: ["sections"],
        additionalProperties: false,
      },
      summaryBoard: {
        type: ["object", "null"],
        properties: {
          cards: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                body: { type: "string" },
                tag: { type: ["string", "null"] },
                sourceIndex: { type: ["integer", "null"] },
              },
              required: ["title", "body"],
              additionalProperties: false,
            },
          },
        },
        required: ["cards"],
        additionalProperties: false,
      },
    },
    required: ["viewType", "title", "sources"],
    additionalProperties: false,
  };
}

export interface ParseResult {
  ok: boolean;
  spec?: LayoutSpec;
  error?: string;
}

/** Parse a raw model string (or object) into a validated LayoutSpec. */
export function parseLayoutSpec(raw: string | unknown): ParseResult {
  let candidate: unknown = raw;
  if (typeof raw === "string") {
    const json = extractJson(raw);
    if (json === null) return { ok: false, error: "No JSON object found in model output." };
    try {
      candidate = JSON.parse(json);
    } catch (e) {
      return { ok: false, error: `Invalid JSON: ${(e as Error).message}` };
    }
  }
  const result = LayoutSpecSchema.safeParse(candidate);
  if (!result.success) {
    return { ok: false, error: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  }
  return { ok: true, spec: result.data };
}

/**
 * Pull the first balanced top-level JSON object out of a string. Handles models
 * that wrap output in prose or ```json fences despite instructions.
 */
export function extractJson(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  let inStr = false;
  let escape = false;
  for (let i = start; i < body.length; i++) {
    const ch = body[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === "\\") {
      escape = true;
      continue;
    }
    if (ch === '"') inStr = !inStr;
    if (inStr) continue;
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return body.slice(start, i + 1);
    }
  }
  return null;
}
