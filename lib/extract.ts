import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";
import { assertPublicHttpUrl } from "./public-url";

const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS) || 12_000;
const FETCH_MAX_BYTES = Number(process.env.FETCH_MAX_BYTES) || 2_000_000;
const MAX_REDIRECTS = 5;
const USER_AGENT = "tabsmith/0.1 (+https://github.com/; open-source layout generator)";

// Rough token budget shared across all sources (~8K tokens ≈ 32K chars).
export const TOTAL_CHAR_BUDGET = 32_000;

export interface ExtractedSource {
  index: number;
  url: string;
  title: string;
  text: string;
  ok: boolean;
  error?: string;
}

/** Fetch one URL, honor robots.txt, and extract readable content. */
export async function extractUrl(url: string, index: number): Promise<ExtractedSource> {
  try {
    const parsed = await assertPublicHttpUrl(url);
    const normalizedUrl = parsed.toString();
    const base: ExtractedSource = { index, url: normalizedUrl, title: normalizedUrl, text: "", ok: false };

    const allowed = await robotsAllows(parsed);
    if (!allowed) {
      return { ...base, error: "Blocked by the site's robots.txt." };
    }

    let html: string;
    try {
      html = await fetchText(normalizedUrl);
    } catch (e) {
      return { ...base, error: (e as Error).message };
    }

    try {
      const virtualConsole = new VirtualConsole(); // swallow noisy page JS errors
      const dom = new JSDOM(html, { url: normalizedUrl, virtualConsole });
      const reader = new Readability(dom.window.document);
      const article = reader.parse();
      const title = article?.title?.trim() || dom.window.document.title?.trim() || parsed.hostname;
      const text = (article?.textContent || "").replace(/\s+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
      if (!text) {
        return { ...base, title, error: "Could not extract readable text." };
      }
      return { index, url: normalizedUrl, title, text, ok: true };
    } catch (e) {
      return { ...base, error: `Extraction failed: ${(e as Error).message}` };
    }
  } catch (e) {
    return {
      index,
      url,
      title: url,
      text: "",
      ok: false,
      error: (e as Error).message,
    };
  }
}

async function fetchText(url: string): Promise<string> {
  try {
    const res = await fetchWithPublicRedirects(url, {
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
    });
    if (!res.ok) throw new Error(`Server returned ${res.status}.`);
    const type = res.headers.get("content-type") || "";
    if (!type.includes("html") && !type.includes("text")) {
      throw new Error(`Unsupported content type: ${type || "unknown"}.`);
    }
    const reader = res.body?.getReader();
    if (!reader) return await res.text();
    // Stream with a hard byte cap so a giant page can't exhaust memory.
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        received += value.byteLength;
        if (received > FETCH_MAX_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    return new TextDecoder().decode(concat(chunks));
  } catch (e) {
    if ((e as Error).name === "AbortError") throw new Error("Timed out fetching the page.");
    throw new Error(`Fetch failed: ${(e as Error).message}`);
  }
}

function concat(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((n, c) => n + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

/**
 * Minimal robots.txt check for our user-agent (falls back to `*`). We fail
 * open on network errors — a missing/unreachable robots.txt means "allowed",
 * matching the RFC's guidance.
 */
async function robotsAllows(target: URL): Promise<boolean> {
  const robotsUrl = `${target.protocol}//${target.host}/robots.txt`;
  let body: string;
  try {
    const res = await fetchWithPublicRedirects(robotsUrl, {
      headers: { "user-agent": USER_AGENT },
      timeoutMs: 4000,
    });
    if (!res.ok) return true;
    body = await res.text();
  } catch {
    return true;
  }

  const rules = parseRobots(body);
  const path = target.pathname || "/";
  return !rules.some((rule) => path.startsWith(rule));
}

async function fetchWithPublicRedirects(
  startUrl: string,
  options: { headers: HeadersInit; timeoutMs?: number },
): Promise<Response> {
  let current = await assertPublicHttpUrl(startUrl);

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(current, {
        signal: controller.signal,
        headers: options.headers,
        redirect: "manual",
      });

      if (!isRedirectStatus(res.status)) return res;
      const location = res.headers.get("location");
      if (!location) throw new Error("Redirect missing Location header.");
      current = await assertPublicHttpUrl(new URL(location, current).toString());
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("Too many redirects.");
}

function isRedirectStatus(status: number): boolean {
  return status === 301 || status === 302 || status === 303 || status === 307 || status === 308;
}

function parseRobots(body: string): string[] {
  const lines = body.split(/\r?\n/).map((l) => l.replace(/#.*$/, "").trim());
  const groups: { agents: string[]; disallows: string[] }[] = [];
  let current: { agents: string[]; disallows: string[] } | null = null;
  let lastWasAgent = false;
  for (const line of lines) {
    const [rawKey, ...rest] = line.split(":");
    if (!rest.length) continue;
    const key = rawKey.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], disallows: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if (key === "disallow" && current) {
      if (value) current.disallows.push(value);
      lastWasAgent = false;
    } else {
      lastWasAgent = false;
    }
  }
  const applicable =
    groups.find((g) => g.agents.includes("tabsmith")) ||
    groups.find((g) => g.agents.includes("*"));
  return applicable ? applicable.disallows : [];
}

/**
 * Trim extracted sources to fit a shared character budget so we don't blow the
 * token cost cap. Longer sources are proportionally truncated.
 */
export function budgetSources(sources: ExtractedSource[]): ExtractedSource[] {
  const ok = sources.filter((s) => s.ok);
  if (ok.length === 0) return sources;
  const perSource = Math.floor(TOTAL_CHAR_BUDGET / ok.length);
  return sources.map((s) =>
    s.ok && s.text.length > perSource
      ? { ...s, text: s.text.slice(0, perSource) + "\n…[truncated]" }
      : s,
  );
}
