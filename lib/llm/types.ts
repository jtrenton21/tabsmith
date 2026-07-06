export interface GenerateRequest {
  /** Fully-assembled system prompt. */
  system: string;
  /** User message (goal + extracted source content). */
  user: string;
  /** JSON Schema the output must conform to. */
  jsonSchema: Record<string, unknown>;
  /** Emitted for each streamed text delta, so the caller can show progress. */
  onDelta?: (text: string) => void;
}

export interface GenerateResult {
  /** Raw text of the model's final message (expected to be JSON). */
  text: string;
  /** Rough token accounting for the dev cost footer. */
  usage: { inputTokens: number; outputTokens: number };
  /** Model id that served the request. */
  model: string;
}

export interface LlmProvider {
  readonly name: "anthropic" | "gemini";
  readonly model: string;
  generate(req: GenerateRequest): Promise<GenerateResult>;
}

export class LlmConfigError extends Error {}
