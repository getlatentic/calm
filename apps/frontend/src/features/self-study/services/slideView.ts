import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import type { LessonSlide } from "./lessonSlides";

/** What a check-in has marked in the note: the section last read, and the strategy sent to it. */
export type SlideMarks = {
  lastRead: null | string;
  strategy: null | StrategyInNote;
};

export type SlideView = {
  backDisabled: boolean;
  dotKeys: readonly string[];
  forwardDisabled: boolean;
  isLastRead: boolean;
  nextIndex: number;
  nextLabel: string;
  previousIndex: number;
  progress: string;
  slide: LessonSlide;
  strategy: null | StrategyInNote;
};

export function nextLabel(current: LessonSlide, next: LessonSlide | undefined): string {
  if (next?.part !== "practice") {
    return "Next";
  }
  return current.part === "practice" ? "Next question" : "Next: your turn";
}

function progressLabel(slide: LessonSlide, sections: number): string {
  const section = `Section ${slide.sectionIndex + 1} of ${sections}`;
  if (!slide.question) {
    return section;
  }
  return `${section} · Your turn, question ${slide.question.number} of ${slide.question.total}`;
}

/** What the open slide shows and which way the learner can move; null when the index points at no slide. */
export function slideView(
  slides: readonly LessonSlide[],
  index: number,
  sections: number,
  marks: SlideMarks,
): null | SlideView {
  const { lastRead, strategy } = marks;
  const slide = slides.at(index);
  if (slide === undefined) {
    return null;
  }
  const stepId = slide.section.step_id;
  return {
    slide,
    progress: progressLabel(slide, sections),
    dotKeys: slides.map((dot) => dot.key),
    isLastRead: lastRead === stepId,
    strategy: strategy?.sectionId === stepId ? strategy : null,
    backDisabled: index === 0,
    forwardDisabled: index >= slides.length - 1,
    nextLabel: nextLabel(slide, slides[index + 1]),
    previousIndex: index - 1,
    nextIndex: index + 1,
  };
}
