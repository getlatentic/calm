import type { CompactLearnerTrait } from "./raterPresentation";

export type H2HeaderInput = {
  activeIndex: number;
  activeObjectiveMisconception?: null | string;
  learnerTraits: CompactLearnerTrait[];
  lessonSubtitle?: null | string;
  lessonTitle?: null | string;
  masteredSection?: null | string;
  objectiveCount: number;
  sectionCount: number;
};

export type H2HeaderView = {
  learnerTraitSummary: string;
  lessonFocus: string;
  masteredNote: null | string;
  misconceptionNote: string;
  scopeLabel: string;
  secondaryLessonLine: null | string;
  sectionPosition: string;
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
