import { ReactNode, useEffect, useState } from "react";

import { Picker } from "@/shared/components/ui/Picker";

/** One slide in the journey deck. */
export type JourneySlide = {
  title: string;
  subtitle?: string;
  body: ReactNode;
  /** Optional per-step drill-down (e.g. "how this was generated") shown below the body. */
  trace?: ReactNode;
};

function StepList({
  slides,
  current,
  onGo,
}: {
  slides: JourneySlide[];
  current: number;
  onGo: (index: number) => void;
}) {
  return (
    <ol className="hidden text-sm lg:block">
      {slides.map((item, i) => (
        <li key={item.title}>
          <button
            type="button"
            aria-current={i === current ? "step" : undefined}
            onClick={() => onGo(i)}
            className={`w-full border-l-2 py-1.5 pl-3 text-left ${
              i === current
                ? "border-(--accent) font-medium text-(--ink)"
                : "border-transparent text-(--muted) hover:text-(--ink)"
            }`}
          >
            <span className="mr-2 tabular-nums text-(--faint)">{i + 1}</span>
            {item.title}
          </button>
        </li>
      ))}
    </ol>
  );
}

/**
 * A journey walked one step at a time: the steps listed down the side with any controls
 * above them, and the current step in a single panel with its neighbours named at its foot.
 * The ← → keys move between steps.
 */
export function JourneySlides({
  slides,
  controls,
}: {
  slides: JourneySlide[];
  controls?: ReactNode;
}) {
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

  if (!slide) return <p className="text-sm text-(--muted)">Nothing to walk through yet.</p>;

  const go = (to: number) => setIndex(Math.min(Math.max(to, 0), slides.length - 1));
  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-wrap items-end gap-4 lg:sticky lg:top-4 lg:block lg:space-y-6 lg:self-start">
        {controls}
        <div className="lg:hidden">
          <Picker
            stacked
            label="Step"
            options={slides.map((item, i) => ({
              value: String(i),
              label: `${i + 1}. ${item.title}`,
            }))}
            value={String(current)}
            onChange={(value) => go(Number(value))}
          />
        </div>
        <StepList slides={slides} current={current} onGo={go} />
      </aside>

      <section className="min-w-0 self-start border border-(--line) bg-(--surface)">
        <header className="border-b border-(--line) px-6 py-4">
          <p className="text-xs text-(--muted)">
            Step {current + 1} of {slides.length}
          </p>
          <h2 className="text-lg font-semibold text-(--ink)">{slide.title}</h2>
          {slide.subtitle ? <p className="text-sm text-(--muted)">{slide.subtitle}</p> : null}
        </header>
        <div className="space-y-4 px-6 py-5">
          {slide.body}
          {slide.trace ? <div key={`trace-${current}`}>{slide.trace}</div> : null}
        </div>
        <footer className="flex items-center justify-between gap-3 border-t border-(--line) px-6 py-3 text-sm">
          <button
            type="button"
            onClick={() => go(current - 1)}
            disabled={current === 0}
            className="text-(--muted) hover:text-(--ink) disabled:invisible"
          >
            ‹ {current > 0 ? slides[current - 1].title : ""}
          </button>
          <button
            type="button"
            onClick={() => go(current + 1)}
            disabled={current === slides.length - 1}
            className="font-medium text-(--ink) hover:text-(--accent-deep) disabled:invisible"
          >
            {current < slides.length - 1 ? slides[current + 1].title : ""} ›
          </button>
        </footer>
      </section>
    </div>
  );
}
