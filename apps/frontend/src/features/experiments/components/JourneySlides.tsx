import { ReactNode, useEffect, useState } from "react";

/** One slide in the journey deck. */
export type JourneySlide = {
  title: string;
  subtitle?: string;
  body: ReactNode;
  /** Optional per-step drill-down (e.g. "how this was generated") shown below the card. */
  trace?: ReactNode;
};

/**
 * A progressive slide deck: one journey step at a time, reached from the numbered list of
 * steps, the previous and next steps' names, or the ← → keys.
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
    return <p className="text-sm text-(--muted)">Nothing to walk through yet.</p>;
  }

  const go = (to: number) => setIndex(Math.min(Math.max(to, 0), slides.length - 1));
  return (
    <div className="space-y-6">
      <ol className="flex flex-wrap gap-x-5 gap-y-1 border-b border-(--line) pb-3 text-sm">
        {slides.map((item, i) => (
          <li key={item.title}>
            <button
              type="button"
              aria-current={i === current ? "step" : undefined}
              onClick={() => go(i)}
              className={
                i === current ? "font-medium text-(--ink)" : "text-(--muted) hover:text-(--ink)"
              }
            >
              <span className="mr-1.5 text-(--faint)">{i + 1}</span>
              {item.title}
            </button>
          </li>
        ))}
      </ol>

      <section className="space-y-4">
        <header>
          <h2 className="text-lg font-semibold text-(--ink)">{slide.title}</h2>
          {slide.subtitle ? <p className="text-sm text-(--muted)">{slide.subtitle}</p> : null}
        </header>
        <div>{slide.body}</div>
      </section>

      {slide.trace ? <div key={`trace-${current}`}>{slide.trace}</div> : null}

      <div className="flex items-center justify-between gap-3 border-t border-(--line) pt-4 text-sm">
        <button
          type="button"
          onClick={() => go(current - 1)}
          disabled={current === 0}
          className="text-(--muted) hover:text-(--ink) disabled:opacity-40"
        >
          ‹ {current > 0 ? slides[current - 1].title : "Previous"}
        </button>
        <button
          type="button"
          onClick={() => go(current + 1)}
          disabled={current === slides.length - 1}
          className="font-medium text-(--ink) hover:text-(--accent-deep) disabled:opacity-40"
        >
          {current < slides.length - 1 ? slides[current + 1].title : "Next"} ›
        </button>
      </div>
    </div>
  );
}
