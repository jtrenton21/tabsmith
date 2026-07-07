import { ExtractedSource } from "./extract";
import { layoutJsonSchema, VIEW_TYPES, ViewType } from "./schema";

export interface PromptInput {
  goal: string;
  sources: ExtractedSource[];
  forcedType?: ViewType;
  /** "Regenerate with direction" steer, e.g. "more detail on price". */
  direction?: string;
}

export function buildSystemPrompt(forcedType?: ViewType): string {
  const schema = JSON.stringify(layoutJsonSchema(forcedType), null, 2);
  return `You are tabsmith, a tool that turns a few web pages plus a user's goal into ONE custom, interactive view.

Your job: read the extracted page content, then produce a single layout spec as JSON that best serves the goal.

View types you can choose from:
- comparison_table — compare items across attributes (best for "compare X, Y, Z").
- itinerary — a time-ordered plan grouped into days (best for trips, schedules, sequences).
- study_guide — sections of key points plus flashcards (best for learning/summarizing material).
- summary_board — a board of titled cards (best for briefs, roundups, "what are these about").

${forcedType ? `The user has REQUIRED the "${forcedType}" view. Set viewType to exactly that.` : `Choose the single viewType (${VIEW_TYPES.join(", ")}) that best fits the goal.`}

Rules:
- Fill ONLY the payload field matching viewType (comparisonTable | itinerary | studyGuide | summaryBoard). Leave the others null/absent.
- For itinerary items that are physical places (landmarks, neighborhoods, venues, cities), include approximate decimal "lat" and "lng" coordinates so they can be mapped. Use your best-known coordinates; if an item has no single physical location (e.g. "free afternoon", "travel day"), leave lat/lng null. Never invent coordinates for a place you don't recognize — use null instead.
- Populate "sources" with one entry per input source, using the given index, url, and a concise human title.
- Attribute EVERY fact to its source: set "sourceIndex" on cells/points/items/cards to the index of the source it came from. Use null only when a value is synthesized across multiple sources.
- Be accurate. Do not invent facts that are not supported by the provided content. If a source failed to load, work with the rest and don't fabricate its data.
- Keep values tight and scannable — short phrases, not paragraphs, in table cells and list items.
- Output ONLY the JSON object. No prose, no markdown fences.

Output must conform to this JSON Schema:
${schema}`;
}

export function buildUserPrompt(input: PromptInput): string {
  const parts: string[] = [];
  parts.push(`GOAL: ${input.goal}`);
  if (input.direction) {
    parts.push(`\nREVISION DIRECTION (adjust the previous approach accordingly): ${input.direction}`);
  }
  parts.push(`\nSOURCES (${input.sources.length}):`);
  input.sources.forEach((s) => {
    if (s.ok) {
      parts.push(`\n--- SOURCE ${s.index} — ${s.title} (${s.url}) ---\n${s.text}`);
    } else {
      parts.push(`\n--- SOURCE ${s.index} — ${s.url} — FAILED TO LOAD: ${s.error} ---`);
    }
  });
  parts.push(`\nProduce the layout spec now as a single JSON object.`);
  return parts.join("\n");
}

/** Prompt used for the one-shot repair round-trip when validation fails. */
export function buildRepairPrompt(previous: string, error: string): string {
  return `The JSON you produced did not validate. Errors: ${error}

Here is what you produced:
${previous}

Return a corrected JSON object that fixes these errors and conforms to the schema. Output ONLY the JSON object.`;
}
