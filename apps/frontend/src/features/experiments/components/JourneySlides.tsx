"use client";

import { ReactNode, useEffect, useState } from "react";

import { Button } from "@/shared/components/ui/Button";

/** One slide in the journey deck. */
export type JourneySlide = {
  title: string;
  subtitle?: string;
  body: ReactNode;
  /** Optional per-step drill-down (e.g. "how this was generated") shown below the card. */
  trace?: ReactNode;
};

/**
 * A progressive slide deck: shows one journey step at a time with dot navigation,
 * Previous/Next controls and ← → arrow keys — a presentation flow rather than a long
 * scroll. The current slide's body scrolls internally if it's a long study pack.
 */
export function JourneySlides({ slides }: { slides: JourneySlide[] }) {
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(slides.length - 1, 0));
  const slide = slides[current];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setIndex((i) => Math.min(i + 1, slides.length - 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [slides.length]);

  if (!slide) {
    return (
      <p className="rounded-2xl border border-dashed border-(--line) bg-white/60 p-8 text-center text-sm text-(--muted)">
        Nothing to walk through yet.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {slides.map((item, i) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Go to step ${i + 1}: ${item.title}`}
              onClick={() => setIndex(i)}
              className={`h-2.5 rounded-full transition-all ${
                i === current ? "w-8 bg-(--accent)" : "w-2.5 bg-(--line) hover:bg-(--accent-soft)"
              }`}
            />
          ))}
        </div>
        <span className="shrink-0 text-xs font-semibold text-(--muted)">
          Step {current + 1} of {slides.length}
        </span>
      </div>

      <div className="rounded-2xl border border-(--line) bg-white shadow-sm">
        <header className="flex items-center gap-3 border-b border-(--line) p-5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-(--accent) text-sm font-semibold text-white">
            {current + 1}
          </span>
          <div>
            <h2 className="text-xl font-semibold text-(--ink)">{slide.title}</h2>
            {slide.subtitle ? <p className="text-xs text-(--muted)">{slide.subtitle}</p> : null}
          </div>
        </header>
        <div className="max-h-[62vh] overflow-y-auto p-5">{slide.body}</div>
      </div>

      {slide.trace ? <div key={`trace-${current}`}>{slide.trace}</div> : null}

      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => setIndex((i) => Math.max(i - 1, 0))}
          disabled={current === 0}
        >
          ‹ Previous
        </Button>
        <span className="hidden text-xs text-(--muted) sm:block">Use ← → to navigate</span>
        <Button
          onClick={() => setIndex((i) => Math.min(i + 1, slides.length - 1))}
          disabled={current === slides.length - 1}
        >
          Next ›
        </Button>
      </div>
    </div>
  );
}
