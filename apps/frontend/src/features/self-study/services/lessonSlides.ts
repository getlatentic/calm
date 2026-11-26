import type { ReviewNoteSection } from "@calm/react";

/** One slide of a lesson: a section's teaching, or its practice questions on a slide of their own. */
export interface LessonSlide {
  key: string;
  sectionIndex: number;
  part: "learn" | "practice";
  section: ReviewNoteSection;
}

/**
 * The lesson as slides, one section after another. A section's practice questions come on the
 * slide after its teaching, so the learner works through the content before being asked about it.
 */
export function lessonSlides(steps: readonly ReviewNoteSection[]): LessonSlide[] {
  return steps.flatMap((step, sectionIndex) => {
    const learn = step.blocks.filter((block) => block.type !== "practice");
    const practice = step.blocks.filter((block) => block.type === "practice");
    const slides: LessonSlide[] = [];
    if (learn.length > 0 || practice.length === 0) slides.push({ key: `${step.step_id}:learn`, sectionIndex, part: "learn", section: { ...step, blocks: learn } });
    if (practice.length > 0) slides.push({ key: `${step.step_id}:practice`, sectionIndex, part: "practice", section: { ...step, blocks: practice } });
    return slides;
  });
}

/** The first slide of a section, where a check-in that sends the learner back to it lands. */
export function firstSlideOf(slides: readonly LessonSlide[], sectionIndex: number): number {
  return Math.max(0, slides.findIndex((slide) => slide.sectionIndex === sectionIndex));
}
