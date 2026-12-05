import type { CompactLearnerTrait } from "./raterPresentation";

export type H2HeaderInput = {
  activeIndex: number;
  sectionCount: number;
  objectiveCount: number;
  learnerTraits: CompactLearnerTrait[];
  lessonTitle?: string | null;
  lessonSubtitle?: string | null;
  masteredSection?: string | null;
  activeObjectiveMisconception?: string | null;
};

export type H2HeaderView = {
  sectionPosition: string;
  scopeLabel: string;
  lessonFocus: string;
  secondaryLessonLine: string | null;
  misconceptionNote: string;
  learnerTraitSummary: string;
  masteredNote: string | null;
};

const NO_MISCONCEPTION_NOTE = "No misconception recorded — mark Misconception help N/A.";

export function h2HeaderView(input: H2HeaderInput): H2HeaderView {
  const { lessonTitle, lessonSubtitle } = input;
  const misconception = input.activeObjectiveMisconception?.trim();
  const showSecondaryLessonLine = lessonSubtitle && lessonTitle && lessonTitle !== lessonSubtitle;
  return {
    sectionPosition: `Section ${input.activeIndex + 1} of ${input.sectionCount}`,
    scopeLabel: `${input.objectiveCount} objective${input.objectiveCount === 1 ? "" : "s"} in scope`,
    lessonFocus: lessonSubtitle ?? lessonTitle ?? "Lesson focus unavailable",
    secondaryLessonLine: showSecondaryLessonLine ? lessonTitle : null,
    misconceptionNote: misconception ? `Recorded misconception: ${misconception}` : NO_MISCONCEPTION_NOTE,
    learnerTraitSummary: input.learnerTraits.map((trait) => `${trait.key}: ${trait.value}`).join(" · "),
    masteredNote: input.masteredSection ? `Already secure: ${input.masteredSection}` : null,
  };
}
