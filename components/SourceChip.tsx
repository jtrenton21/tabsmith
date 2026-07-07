"use client";

import { Source } from "@/lib/schema";
import { normalizeHttpUrl } from "@/lib/url";

/**
 * Attribution chip: shows which source a fact came from. Hover/focus reveals
 * the title; click opens the URL. Keyboard-accessible.
 */
export function SourceChip({
  sources,
  index,
}: {
  sources: Source[];
  index?: number | null;
}) {
  if (index === null || index === undefined) return null;
  const source = sources.find((s) => s.index === index);
  if (!source) return null;
  const href = normalizeHttpUrl(source.url);

  if (!href) {
    return (
      <span
        title={`Source: ${source.title}`}
        className="group relative ml-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-soft px-[5px] align-super text-[0.7rem] font-medium text-accent"
        aria-label={`Source ${index + 1}: ${source.title}`}
      >
        {index + 1}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={`Source: ${source.title}`}
      className="group relative ml-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent-soft px-[5px] align-super text-[0.7rem] font-medium text-accent no-underline transition-colors hover:bg-accent hover:text-ink-950"
      aria-label={`Source ${index + 1}: ${source.title}`}
    >
      {index + 1}
    </a>
  );
}
