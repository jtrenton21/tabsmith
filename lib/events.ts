import { LayoutSpec, ViewType } from "./schema";

/** Events streamed (NDJSON, one per line) from POST /api/generate. */
export type StreamEvent =
  | { type: "source_status"; index: number; url: string; state: "fetching" }
  | {
      type: "source_status";
      index: number;
      url: string;
      state: "ok" | "failed";
      title?: string;
      error?: string;
    }
  | { type: "stage"; stage: "reading" | "choosing" | "building" | "validating" | "repairing" }
  | { type: "progress"; chars: number }
  | { type: "notice"; message: string }
  | {
      type: "done";
      spec: LayoutSpec;
      provider: string;
      model: string;
      usage: { inputTokens: number; outputTokens: number };
      forcedType?: ViewType;
    }
  | { type: "error"; message: string };
