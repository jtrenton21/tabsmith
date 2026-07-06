"use client";

import { useState } from "react";
import { Source, StudyGuide } from "@/lib/schema";
import { SourceChip } from "@/components/SourceChip";

export function StudyGuideView({ guide, sources }: { guide: StudyGuide; sources: Source[] }) {
  return (
    <div className="animate-fade-up space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        {guide.sections.map((section, si) => (
          <section key={si} className="rounded-xl border border-hairline bg-ink-900 p-5">
            <h3 className="mb-3 font-display text-lg font-semibold">{section.heading}</h3>
            <ul className="space-y-2">
              {section.points.map((p, pi) => (
                <li key={pi} className="flex text-sm leading-relaxed">
                  <span className="mr-2 mt-2 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  <span>
                    {p.text}
                    <SourceChip sources={sources} index={p.sourceIndex} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {guide.flashcards.length > 0 && (
        <section>
          <h3 className="mb-3 font-display text-lg font-semibold">Flashcards</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {guide.flashcards.map((card, i) => (
              <Flashcard key={i} front={card.front} back={card.back}>
                <SourceChip sources={sources} index={card.sourceIndex} />
              </Flashcard>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function Flashcard({
  front,
  back,
  children,
}: {
  front: string;
  back: string;
  children?: React.ReactNode;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      onClick={() => setFlipped((f) => !f)}
      className="min-h-[7rem] rounded-xl border border-hairline bg-ink-900 p-4 text-left transition-colors hover:border-accent/40"
      aria-pressed={flipped}
      aria-label={flipped ? `Answer: ${back}` : `Question: ${front}. Click to reveal answer.`}
    >
      <span className="mb-1 block text-[0.7rem] uppercase tracking-wide text-faint">
        {flipped ? "Answer" : "Question"}
      </span>
      <span className="block text-sm">
        {flipped ? back : front}
        {flipped && children}
      </span>
    </button>
  );
}
