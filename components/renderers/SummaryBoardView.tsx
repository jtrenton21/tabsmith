"use client";

import { Source, SummaryBoard } from "@/lib/schema";
import { SourceChip } from "@/components/SourceChip";

export function SummaryBoardView({ board, sources }: { board: SummaryBoard; sources: Source[] }) {
  return (
    <div className="grid gap-4 animate-fade-up sm:grid-cols-2 lg:grid-cols-3">
      {board.cards.map((card, i) => (
        <article key={i} className="flex flex-col rounded-xl border border-hairline bg-ink-900 p-5">
          {card.tag && (
            <span className="mb-2 inline-flex w-fit rounded-full bg-accent-soft px-2 py-0.5 text-[0.7rem] font-medium text-accent">
              {card.tag}
            </span>
          )}
          <h3 className="mb-2 font-display text-base font-semibold">{card.title}</h3>
          <p className="text-sm leading-relaxed text-muted">
            {card.body}
            <SourceChip sources={sources} index={card.sourceIndex} />
          </p>
        </article>
      ))}
    </div>
  );
}
