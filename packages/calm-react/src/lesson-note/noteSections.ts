import type { LessonStepStructured } from "../blocks/lesson-schema";
import type { NoteSection } from "../content-types";

export type NoteLayout = "prepared" | "class";

/** The layouts a teacher can switch between, the chosen one marked. */
export function layoutOptions(layout: NoteLayout): { value: NoteLayout; label: string; selected: boolean }[] {
  const options: { value: NoteLayout; label: string }[] = [
    { value: "prepared", label: "As prepared" },
    { value: "class", label: "As used in class" },
  ];
  return options.map((option) => ({ ...option, selected: option.value === layout }));
}

/** One section of the note as it is drawn: its label, its body, and the step whose activities show above it. */
export type NoteSectionView = {
  key: string;
  label: string;
  body: string;
  /** The plan's step, set only when the note is shown as prepared. */
  prose: LessonStepStructured | null;
};

/** "Step 2", and the step's title after it when the plan names one. */
export function stepLabel(index: number, step: LessonStepStructured | undefined): string {
  const title = step?.title ? ` · ${step.title}` : "";
  return `Step ${index + 1}${title}`;
}

export function noteSectionViews({
  sections,
  steps,
  layout,
}: {
  sections: readonly NoteSection[];
  steps: readonly LessonStepStructured[] | undefined;
  layout: NoteLayout;
}): NoteSectionView[] {
  const byId = new Map((steps ?? []).map((step) => [step.step_id, step]));
  const prepared = Boolean(steps) && layout === "prepared";
  return sections.map((section, index) => {
    const step = byId.get(section.step_id);
    return {
      key: section.step_id,
      label: stepLabel(index, step),
      body: section.body,
      prose: prepared && step ? step : null,
    };
  });
}
