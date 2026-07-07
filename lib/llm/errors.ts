import { LlmConfigError } from "./types";

export interface ClassifiedError {
  /** Whether retrying the request could plausibly succeed. */
  retryable: boolean;
  /** User-facing, actionable message (no raw provider JSON). */
  message: string;
}

/**
 * Map a raw provider/SDK error into a retryable flag + a friendly message.
 * Works across Anthropic and Gemini by checking HTTP status, error-type
 * strings, and message text rather than provider-specific classes.
 */
export function classifyProviderError(err: unknown): ClassifiedError {
  if (err instanceof LlmConfigError) {
    return { retryable: false, message: err.message };
  }

  const e = err as { status?: number; error?: { type?: string }; message?: string };
  const status = typeof e?.status === "number" ? e.status : undefined;
  const type = e?.error?.type || "";
  const text = `${type} ${e?.message ?? ""}`.toLowerCase();

  const isOverloaded = status === 529 || /overload/.test(text);
  const isRateLimited = status === 429 || /rate.?limit|quota|resource_exhausted/.test(text);
  const isServer = (status !== undefined && status >= 500) || /internal|unavailable|timeout|econn|fetch failed/.test(text);
  const isAuth = status === 401 || status === 403 || /api[_ ]?key|unauthorized|permission|forbidden|invalid.*credential/.test(text);

  if (isAuth) {
    return {
      retryable: false,
      message: "The provider rejected the request — check that your API key is valid and has access to the model.",
    };
  }
  if (isOverloaded) {
    return {
      retryable: true,
      message: "The model provider is temporarily overloaded. This is on their end, not yours — please try again in a moment.",
    };
  }
  if (isRateLimited) {
    return {
      retryable: true,
      message: "Rate limit reached for your API key. Wait a few seconds and try again.",
    };
  }
  if (isServer) {
    return {
      retryable: true,
      message: "The model provider had a temporary server error. Please try again.",
    };
  }
  return {
    retryable: false,
    message: `Generation failed: ${e?.message || "unknown error"}`,
  };
}
