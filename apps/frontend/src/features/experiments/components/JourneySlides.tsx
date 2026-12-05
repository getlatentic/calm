import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Picker } from "@/shared/components/ui/Picker";

import { useJourneyIndex } from "../hooks/useJourneyIndex";
import {
  type DeckNeighbour,
  deckNeighbours,
  type DeckStep,
  deckSteps,
  slideKicker,
  stepPickerOptions,
} from "../lib/journeyDeck";
import { Note } from "./ExperimentText";

/** One slide in the journey deck. */
export type JourneySlide = {
  body: ReactNode;
  /** The part of the journey the step belongs to, headed once above its first step. */
  chapter?: string;
  subtitle?: string;
  title: string;
  /** Optional per-step drill-down (e.g. "how this was generated") shown below the body. */
};

function ChapterHeading({ title, first }: { first: boolean; title: string }) {
  const topPadding = first ? "" : "pt-4";
  return <p className={`pb-1 text-xs font-medium text-muted-foreground ${topPadding}`}>{title}</p>;
}

function StepList({ steps, onGo }: { onGo: (index: number) => void; steps: DeckStep[] }) {
  return (
    <ol className="hidden text-sm lg:block">
      {steps.map((step, index) => (
        <li key={step.title}>
          {step.chapterHeading && <ChapterHeading first={step.isFirst} title={step.chapterHeading} />}
          <Button
            aria-current={step.ariaCurrent}
            className={step.className}
            variant="ghost"
            onClick={() => onGo(index)}
          >
            <span className="mr-2 text-muted-foreground/70 tabular-nums">{step.number}</span>
            {step.title}
          </Button>
        </li>
      ))}
    </ol>
  );
}

function DeckLayout({ children }: { children: ReactNode }) {
  return <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">{children}</div>;
}

function DeckSidebar({ children }: { children: ReactNode }) {
  return (
    <aside className="flex flex-wrap items-end gap-4 lg:sticky lg:top-4 lg:block lg:space-y-6 lg:self-start">
      {children}
    </aside>
  );
}

function SmallScreenStepPicker({
  options,
  current,
  onGo,
}: {
  current: number;
  onGo: (index: number) => void;
  options: { label: string; value: string }[];
}) {
  return (
    <div className="lg:hidden">
      <Picker
        stacked
        label="Step"
        options={options}
        value={String(current)}
        onChange={(value) => onGo(Number(value))}
      />
    </div>
  );
}

function SlidePanel({ children }: { children: ReactNode }) {
  return <section className="min-w-0 self-start border border-border bg-card">{children}</section>;
}

function SlideHeader({ slide, kicker }: { kicker: string; slide: JourneySlide }) {
  return (
    <header className="border-b border-border px-6 py-4">
      <p className="text-xs text-muted-foreground">{kicker}</p>
      <h2 className="text-lg font-semibold text-foreground">{slide.title}</h2>
      {slide.subtitle && <p className="text-sm text-muted-foreground">{slide.subtitle}</p>}
    </header>
  );
}

function SlideBody({ children }: { children: ReactNode }) {
  return <div className="space-y-4 px-6 py-5">{children}</div>;
}

function SlideNeighbours({
  previous,
  next,
  onGo,
}: {
  next: DeckNeighbour;
  onGo: (index: number) => void;
  previous: DeckNeighbour;
}) {
  return (
    <footer className="flex items-center justify-between gap-3 border-t border-border px-6 py-3 text-sm">
      <Button
        className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline disabled:invisible"
        disabled={previous.disabled}
        variant="link"
        onClick={() => onGo(previous.index)}
      >
        ‹ {previous.label}
      </Button>
      <Button
        className="h-auto px-0 text-foreground hover:text-primary hover:no-underline disabled:invisible"
        disabled={next.disabled}
        variant="link"
        onClick={() => onGo(next.index)}
      >
        {next.label} ›
      </Button>
    </footer>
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
  index: shown,
  onIndexChange,
}: {
  controls?: ReactNode;
  /** The step to show, when a parent keeps it (in the URL, say); else the deck keeps its own. */
  index?: number;
  onIndexChange?: (index: number) => void;
  slides: JourneySlide[];
}) {
  const { current, go } = useJourneyIndex({
    count: slides.length,
    index: shown,
    onIndexChange,
  });
  const slide = slides.at(current);

  if (!slide) {
    return <Note>Nothing to walk through yet.</Note>;
  }
  const neighbours = deckNeighbours(slides, current);
  const kicker = slideKicker(slide, current + 1, slides.length);

  return (
    <DeckLayout>
      <DeckSidebar>
        {controls}
        <SmallScreenStepPicker current={current} options={stepPickerOptions(slides)} onGo={go} />
        <StepList steps={deckSteps(slides, current)} onGo={go} />
      </DeckSidebar>
      <SlidePanel>
        <SlideHeader kicker={kicker} slide={slide} />
        <SlideBody>{slide.body}</SlideBody>
        <SlideNeighbours next={neighbours.next} previous={neighbours.previous} onGo={go} />
      </SlidePanel>
    </DeckLayout>
  );
}
