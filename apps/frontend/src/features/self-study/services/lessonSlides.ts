import type { ReviewNoteSection } from "@calm/react";

/** One slide of a lesson: a section's teaching, or one of its practice questions. */
export type LessonSlide = {
  key: string;
  part: "learn" | "practice";
  /** For a practice slide, which of the section's questions it is: 1 of 4, and so on. */
  question?: { number: number; total: number };
  section: ReviewNoteSection;
  sectionIndex: number;
};

/**
 * The lesson as slides, one section after another. A section's practice questions follow its
 * teaching, one question to a slide, so the learner works through the content before being asked
 * about it and meets the questions one at a time.
 */
export function lessonSlides(steps: readonly ReviewNoteSection[]): LessonSlide[] {
  return steps.flatMap((step, sectionIndex) => {
    const learn = step.blocks.filter((block) => block.type !== "practice");
    const practice = step.blocks.filter((block) => block.type === "practice");
    const slides: LessonSlide[] = [];
    if (learn.length > 0 || practice.length === 0) {
      slides.push({ key: `${step.step_id}:learn`, sectionIndex, part: "learn", section: { ...step, blocks: learn } });
    }
    practice.forEach((block, index) =>
      slides.push({
        key: `${step.step_id}:practice:${block.id}`,
        sectionIndex,
        part: "practice",
        section: { ...step, blocks: [block] },
        question: { number: index + 1, total: practice.length },
      }),
    );
    return slides;
  });
}

/** The first slide of a section, where a check-in that sends the learner back to it lands. */
export function firstSlideOf(slides: readonly LessonSlide[], sectionIndex: number): number {
  return Math.max(
    0,
    slides.findIndex((slide) => slide.sectionIndex === sectionIndex),
  );
}
