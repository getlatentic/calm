import type { LessonStepStructured } from "@calm/react";

import { timelineOf } from "./planSummary";
import { type StepMark, stepMarkOf } from "./stepMark";

type ObjectiveSource = {
  curriculum_objectives?: null | readonly { objective_text: string }[];
  lesson_plan_objectives?: null | readonly { objective_text: string }[];
};

export type PlanStepRowFacts = {
  mark: StepMark | undefined;
  number: number;
  share: number;
  step: LessonStepStructured;
};

/** The objectives a plan states: its own when it has any, otherwise the curriculum's. */
export function objectiveTextsOf(plan: ObjectiveSource): string[] {
  const own = plan.lesson_plan_objectives ?? [];
  const objectives = own.length > 0 ? own : (plan.curriculum_objectives ?? []);
  return objectives.map((objective) => objective.objective_text);
}

/** Each step with its number, its share of the lesson and how the agent's work flags it. */
export function stepRowsOf(
  steps: LessonStepStructured[],
  revisingStepId: null | string | undefined,
  changedStepIds: ReadonlySet<string> | undefined,
): PlanStepRowFacts[] {
  const shares = timelineOf(steps);
  return steps.map((step, at) => ({
    step,
    number: at + 1,
    share: shares[at]?.share ?? 0,
    mark: stepMarkOf(step.step_id, revisingStepId, changedStepIds),
  }));
}
