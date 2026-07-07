import { createAnthropicProvider } from "./anthropic";
import { createGeminiProvider } from "./gemini";
import { LlmConfigError, LlmProvider } from "./types";

export * from "./types";
export * from "./errors";

/** Resolve the active provider from LLM_PROVIDER (defaults to anthropic). */
export function getProvider(): LlmProvider {
  const which = (process.env.LLM_PROVIDER || "anthropic").toLowerCase();
  switch (which) {
    case "anthropic":
      return createAnthropicProvider();
    case "gemini":
      return createGeminiProvider();
    default:
      throw new LlmConfigError(
        `Unknown LLM_PROVIDER "${which}". Use "anthropic" or "gemini".`,
      );
  }
}
