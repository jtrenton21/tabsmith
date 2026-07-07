import { describe, it, expect } from "vitest";
import { classifyProviderError } from "@/lib/llm/errors";
import { LlmConfigError } from "@/lib/llm/types";

describe("classifyProviderError", () => {
  it("treats Anthropic overloaded (529) as retryable with a friendly message", () => {
    const err = { status: 529, error: { type: "overloaded_error" }, message: "Overloaded" };
    const c = classifyProviderError(err);
    expect(c.retryable).toBe(true);
    expect(c.message).toMatch(/overloaded/i);
    expect(c.message).not.toMatch(/overloaded_error/); // no raw type leaked
  });

  it("treats 429 rate limits as retryable", () => {
    expect(classifyProviderError({ status: 429, message: "rate limit" }).retryable).toBe(true);
  });

  it("treats Gemini RESOURCE_EXHAUSTED text as retryable", () => {
    expect(classifyProviderError({ message: "429 RESOURCE_EXHAUSTED quota" }).retryable).toBe(true);
  });

  it("treats 5xx as retryable", () => {
    expect(classifyProviderError({ status: 503, message: "unavailable" }).retryable).toBe(true);
  });

  it("treats auth errors as non-retryable", () => {
    const c = classifyProviderError({ status: 401, message: "invalid x-api-key" });
    expect(c.retryable).toBe(false);
    expect(c.message).toMatch(/api key/i);
  });

  it("passes LlmConfigError message through, non-retryable", () => {
    const c = classifyProviderError(new LlmConfigError("ANTHROPIC_API_KEY is not set."));
    expect(c.retryable).toBe(false);
    expect(c.message).toMatch(/ANTHROPIC_API_KEY/);
  });

  it("falls back to non-retryable for unknown errors", () => {
    const c = classifyProviderError({ message: "something weird" });
    expect(c.retryable).toBe(false);
    expect(c.message).toMatch(/something weird/);
  });
});
