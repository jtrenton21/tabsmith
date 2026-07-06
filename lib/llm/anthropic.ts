import Anthropic from "@anthropic-ai/sdk";
import { GenerateRequest, GenerateResult, LlmConfigError, LlmProvider } from "./types";

const DEFAULT_MODEL = "claude-sonnet-5";

export function createAnthropicProvider(): LlmProvider {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new LlmConfigError(
      "ANTHROPIC_API_KEY is not set. Add it to .env.local (see .env.example).",
    );
  }
  const model = process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  const client = new Anthropic({ apiKey });

  return {
    name: "anthropic",
    model,
    async generate({ system, user, jsonSchema, onDelta }: GenerateRequest): Promise<GenerateResult> {
      // Structured output via output_config.format guarantees the response text
      // is JSON conforming to our schema. We stream so large tables don't hit
      // the SDK's non-streaming HTTP timeout and so the UI can show progress.
      const stream = client.messages.stream({
        model,
        max_tokens: 8000,
        system,
        messages: [{ role: "user", content: user }],
        // @ts-expect-error output_config is newer than the installed SDK types in some versions
        output_config: { format: { type: "json_schema", schema: jsonSchema } },
      });

      stream.on("text", (delta: string) => onDelta?.(delta));

      const final = await stream.finalMessage();
      const text = final.content
        .filter((b): b is Anthropic.TextBlock => b.type === "text")
        .map((b) => b.text)
        .join("");

      return {
        text,
        usage: {
          inputTokens: final.usage.input_tokens ?? 0,
          outputTokens: final.usage.output_tokens ?? 0,
        },
        model,
      };
    },
  };
}
