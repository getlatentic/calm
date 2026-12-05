import type { Activity, Objective, Step } from "../components/editorTypes";

/** The objectives with one objective's text replaced. */
export const withObjectiveText = (objectives: readonly Objective[], index: number, text: string): Objective[] =>
  objectives.map((objective, i) => (i === index ? { ...objective, objective_text: text } : objective));

/** The steps with one step changed in the fields given. */
export const withStepChange = (steps: readonly Step[], index: number, change: Partial<Step>): Step[] =>
  steps.map((step, i) => (i === index ? { ...step, ...change } : step));

/** A step's activities with what one of them says replaced. */
export const withActivityText = (
  activities: readonly Activity[] | undefined,
  index: number,
  what: string,
): Activity[] => (activities ?? []).map((activity, i) => (i === index ? { ...activity, what } : activity));

export type StepRow = { index: number; isEdited: boolean; number: number; step: Step };

/** The steps in order, each with its place, its number for the teacher, and whether it was edited. */
export const stepRowsOf = (steps: readonly Step[], edited: ReadonlySet<string>): StepRow[] =>
  steps.map((step, index) => ({ step, index, number: index + 1, isEdited: edited.has(step.step_id) }));

/** The status line of the editor: how many things differ from the saved plan. */
export function changeLine(changes: number): string {
  if (changes === 0) {
    return "No changes";
  }
  const noun = changes === 1 ? "change" : "changes";
  return `${changes} ${noun}`;
}
