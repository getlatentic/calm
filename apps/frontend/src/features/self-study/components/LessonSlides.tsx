import { ReviewNoteSectionCard } from "@calm/react";

import { Button } from "@/shared/components/ui/button";
import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";
import type { LessonSlide } from "@/features/self-study/services/lessonSlides";
import { cn } from "@/shared/lib/utils";

import { SectionMarks } from "./SectionMarks";

interface Props {
  slides: readonly LessonSlide[];
  index: number;
  onIndexChange: (index: number) => void;
  sections: number;
  /** The section gaze left when a check-in began. */
  lastRead: string | null;
  /** A support the learner chose that is carried out in the lesson. */
  strategy: StrategyInNote | null;
  onFinishStrategy: () => void;
}

/**
 * The lesson one slide at a time: a section's teaching, then its practice questions, with Previous
 * and Next. What a check-in marks on a section shows on whichever of its slides is open.
 */
export function LessonSlides({ slides, index, onIndexChange, sections, lastRead, strategy, onFinishStrategy }: Props) {
  const slide = slides[index];
  if (slide === undefined) return null;
  const stepId = slide.section.step_id;
  return (
    <div className="grid gap-4" data-enter="section" data-section-index={slide.sectionIndex} data-testid="lesson-slides">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-semibold text-ink-2" aria-live="polite">
          Section {slide.sectionIndex + 1} of {sections}
          {slide.part === "practice" ? " · Your turn" : ""}
        </p>
        <div className="flex gap-1.5" aria-hidden>
          {slides.map((dot, dotIndex) => (
            <span key={dot.key} className={cn("size-2 rounded-full", dotIndex === index ? "bg-accent" : dotIndex < index ? "bg-accent/40" : "bg-line-2")} />
          ))}
        </div>
      </div>
      <div key={slide.key} className="animate-in duration-300 fade-in slide-in-from-right-2 motion-reduce:animate-none">
        <SectionMarks lastRead={lastRead === stepId} strategy={strategy?.sectionId === stepId ? strategy : null} onFinish={onFinishStrategy}>
          <ReviewNoteSectionCard section={slide.section} index={slide.sectionIndex} showBand={false} />
        </SectionMarks>
      </div>
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={() => onIndexChange(index - 1)} disabled={index === 0} data-testid="slide-previous">
          Previous
        </Button>
        <Button onClick={() => onIndexChange(index + 1)} disabled={index >= slides.length - 1} data-testid="slide-next">
          {slides[index + 1]?.part === "practice" ? "Next: your turn" : "Next"}
        </Button>
      </div>
    </div>
  );
}
