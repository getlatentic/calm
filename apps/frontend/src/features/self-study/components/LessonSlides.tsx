import { ReviewNoteSectionCard } from "@calm/react";

import { Button } from "@/shared/components/ui/button";
import { slideView } from "@/features/self-study/services/slideView";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import type { LessonSlide } from "@/features/self-study/services/lessonSlides";

import { SectionMarks } from "./SectionMarks";
import { SlideBody, SlideDots, SlideHeader, SlideLayout, SlideNav, SlideProgress } from "./LessonSlidesParts";

type Props = {
  lesson: { slides: readonly LessonSlide[]; sections: number };
  slide: { index: number; onIndexChange: (index: number) => void };
  marks: {
    /** The section gaze left when a check-in began. */
    lastRead: string | null;
    /** A support the learner chose that is carried out in the lesson. */
    strategy: StrategyInNote | null;
    onFinishStrategy: () => void;
  };
}

/**
 * The lesson one slide at a time: a section's teaching, then its practice questions one by one,
 * each with its answer hidden until the learner asks for it. Previous and Next move between them.
 * What a check-in marks on a section shows on whichever of its slides is open.
 */
export function LessonSlides({ lesson, slide, marks }: Props) {
  const { index, onIndexChange } = slide;
  const { lastRead, strategy, onFinishStrategy } = marks;
  const view = slideView(lesson.slides, index, lesson.sections, { lastRead, strategy });
  if (view === null) return null;
  return (
    <SlideLayout sectionIndex={view.slide.sectionIndex}>
      <SlideHeader>
        <SlideProgress>{view.progress}</SlideProgress>
        <SlideDots keys={view.dotKeys} index={index} />
      </SlideHeader>
      <SlideBody key={view.slide.key}>
        <SectionMarks lastRead={view.isLastRead} strategy={view.strategy} onFinish={onFinishStrategy}>
          <ReviewNoteSectionCard section={view.slide.section} index={view.slide.sectionIndex} showBand={false} />
        </SectionMarks>
      </SlideBody>
      <SlideNav>
        <Button variant="outline" onClick={() => onIndexChange(view.previousIndex)} disabled={view.backDisabled} data-testid="slide-previous">
          Previous
        </Button>
        <Button onClick={() => onIndexChange(view.nextIndex)} disabled={view.forwardDisabled} data-testid="slide-next">
          {view.nextLabel}
        </Button>
      </SlideNav>
    </SlideLayout>
  );
}
