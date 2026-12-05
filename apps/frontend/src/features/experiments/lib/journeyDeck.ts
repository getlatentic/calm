type SlideLike = { chapter?: string; subtitle?: string; title: string; };

const STEP_BASE =
  "h-auto w-full justify-start gap-0 whitespace-normal rounded-none border-l-2 py-1.5 pr-0 pl-3 text-left hover:bg-transparent";
const STEP_CURRENT = "border-primary font-medium text-foreground";
const STEP_OTHER = "border-transparent font-normal text-muted-foreground hover:text-foreground";

export type DeckStep = {
  ariaCurrent: "step" | undefined;
  /** The chapter named above this step: only the first step of a chapter has one. */
  chapterHeading: null | string;
  className: string;
  isCurrent: boolean;
  isFirst: boolean;
  /** Where the step stands in the deck, counting from 1. */
  number: number;
  title: string;
};

/** The deck's steps for the side list: numbered, with chapter headings and the current one marked. */
export function deckSteps(slides: readonly SlideLike[], current: number): DeckStep[] {
  return slides.map((slide, index) => {
    const isCurrent = index === current;
    const startsChapter = Boolean(slide.chapter) && slide.chapter !== slides[index - 1]?.chapter;
    return {
      title: slide.title,
      number: index + 1,
      chapterHeading: startsChapter ? (slide.chapter ?? null) : null,
      isFirst: index === 0,
      isCurrent,
      ariaCurrent: isCurrent ? "step" : undefined,
      className: `${STEP_BASE} ${isCurrent ? STEP_CURRENT : STEP_OTHER}`,
    };
  });
}

/** The options of the small-screen step picker. */
export function stepPickerOptions(slides: readonly SlideLike[]) {
  return slides.map((slide, index) => ({
    value: String(index),
    label: `${index + 1}. ${slide.title}`,
  }));
}

/** The line above a slide's title: its chapter, then where it stands. */
export function slideKicker(slide: SlideLike, position: number, total: number): string {
  const chapter = slide.chapter ? `${slide.chapter} · ` : "";
  return `${chapter}Step ${position} of ${total}`;
}

export type DeckNeighbour = { disabled: boolean; index: number; label: string; };

/** The previous and next steps around the current one, named at the foot of the panel. */
export function deckNeighbours(slides: readonly SlideLike[], current: number) {
  const previous = current > 0 ? slides.at(current - 1) : undefined;
  const next = slides.at(current + 1);
  return {
    previous: { label: previous?.title ?? "", disabled: !previous, index: current - 1 } satisfies DeckNeighbour,
    next: { label: next?.title ?? "", disabled: !next, index: current + 1 } satisfies DeckNeighbour,
  };
}

/** Items with their place in the list, counting from 1. */
export function numbered<T>(items: readonly T[]): { item: T; number: number }[] {
  return items.map((item, index) => ({ item, number: index + 1 }));
}
