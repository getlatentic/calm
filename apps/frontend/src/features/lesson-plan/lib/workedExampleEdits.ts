import type { ObjectiveDraft, WorkedExampleStepDraft } from "../manualDraft";

import { removeAt, replaceAt } from "./listEdit";

export type WorkedExample = ObjectiveDraft["workedExample"];
export type StepKey = keyof WorkedExampleStepDraft;

/** The worked example with one field of one step changed. */
export const withStepField = (
  example: WorkedExample,
  stepIndex: number,
  key: StepKey,
  value: string,
): WorkedExample => ({
  ...example,
  steps: replaceAt(example.steps, stepIndex, { ...example.steps[stepIndex], [key]: value }),
});

/** The worked example without the step at `stepIndex`. */
export const withoutStep = (example: WorkedExample, stepIndex: number): WorkedExample => ({
  ...example,
  steps: removeAt(example.steps, stepIndex),
});

/** The worked example with an empty step added, labelled by its number. */
export const withNewStep = (example: WorkedExample): WorkedExample => ({
  ...example,
  steps: [...example.steps, { label: `Step ${example.steps.length + 1}`, content: "" }],
});

/** What the editor can do to an objective's worked example; each reports the whole changed objective. */
export function workedExampleEditsOf(objective: ObjectiveDraft, onChange: (next: ObjectiveDraft) => void) {
  const example = objective.workedExample;
  const change = (next: WorkedExample) => onChange({ ...objective, workedExample: next });
  return {
    setProblem: (problem: string) => change({ ...example, problem }),
    setFinalAnswer: (finalAnswer: string) => change({ ...example, finalAnswer }),
    setStep: (stepIndex: number, key: StepKey, value: string) =>
      change(withStepField(example, stepIndex, key, value)),
    removeStep: (stepIndex: number) => change(withoutStep(example, stepIndex)),
    addStep: () => change(withNewStep(example)),
  };
}
