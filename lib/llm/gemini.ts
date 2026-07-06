import { GoogleGenAI } from "@google/genai";
import { GenerateRequest, GenerateResult, LlmConfigError, LlmProvider } from "./types";

const DEFAULT_MODEL = "gemini-2.5-flash";

export function createGeminiProvider(): LlmProvider {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new LlmConfigError(
      "GEMINI_API_KEY is not set. Add it to .env.local (see .env.example).",
    );
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });

  return {
    name: "gemini",
    model,
    async generate({ system, user, onDelta }: GenerateRequest): Promise<GenerateResult> {
      // Gemini's responseSchema is finicky about union/null types, so we use
      // plain JSON mode (responseMimeType) and lean on the schema embedded in
      // the prompt plus Zod validation + the repair round-trip for the guarantee.
      const stream = await ai.models.generateContentStream({
        model,
        contents: user,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          maxOutputTokens: 8000,
        },
      });

      let text = "";
      let inputTokens = 0;
      let outputTokens = 0;
      for await (const chunk of stream) {
        const delta = chunk.text ?? "";
        if (delta) {
          text += delta;
          onDelta?.(delta);
        }
        const usage = chunk.usageMetadata;
        if (usage) {
          inputTokens = usage.promptTokenCount ?? inputTokens;
          outputTokens = usage.candidatesTokenCount ?? outputTokens;
        }
      }

      return { text, usage: { inputTokens, outputTokens }, model };
    },
  };
}
