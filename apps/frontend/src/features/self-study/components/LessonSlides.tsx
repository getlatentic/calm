import { ReviewNoteSectionCard } from "@calm/react";

import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import type { LessonSlide } from "@/features/self-study/services/lessonSlides";

import { slideView } from "@/features/self-study/services/slideView";
import { Button } from "@/shared/components/ui/button";

import { SlideBody, SlideDots, SlideHeader, SlideLayout, SlideNav, SlideProgress } from "./LessonSlidesParts";
import { SectionMarks } from "./SectionMarks";

type Props = {
  lesson: { sections: number; slides: readonly LessonSlide[] };
  marks: {
    /** The section gaze left when a check-in began. */
    lastRead: null | string;
    onFinishStrategy: () => void;
    /** A support the learner chose that is carried out in the lesson. */
    strategy: null | StrategyInNote;
  };
  slide: { index: number; onIndexChange: (index: number) => void };
};

/**
 * The lesson one slide at a time: a section's teaching, then its practice questions one by one,
 * each with its answer hidden until the learner asks for it. Previous and Next move between them.
 * What a check-in marks on a section shows on whichever of its slides is open.
 */
export function LessonSlides({ lesson, slide, marks }: Props) {
  const { index, onIndexChange } = slide;
  const { lastRead, strategy, onFinishStrategy } = marks;
  const view = slideView(lesson.slides, index, lesson.sections, { lastRead, strategy });
  if (view === null) {
    return null;
  }
  return (
    <SlideLayout sectionIndex={view.slide.sectionIndex}>
      <SlideHeader>
        <SlideProgress>{view.progress}</SlideProgress>
        <SlideDots index={index} keys={view.dotKeys} />
      </SlideHeader>
      <SlideBody key={view.slide.key}>
        <SectionMarks lastRead={view.isLastRead} strategy={view.strategy} onFinish={onFinishStrategy}>
          <ReviewNoteSectionCard index={view.slide.sectionIndex} section={view.slide.section} showBand={false} />
        </SectionMarks>
      </SlideBody>
      <SlideNav>
        <Button
          data-testid="slide-previous"
          disabled={view.backDisabled}
          variant="outline"
          onClick={() => onIndexChange(view.previousIndex)}
        >
          Previous
        </Button>
        <Button data-testid="slide-next" disabled={view.forwardDisabled} onClick={() => onIndexChange(view.nextIndex)}>
          {view.nextLabel}
        </Button>
      </SlideNav>
    </SlideLayout>
  );
}
