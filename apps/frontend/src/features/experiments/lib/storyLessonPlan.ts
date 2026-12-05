import type { ExperimentStoryLessonPlan } from "./experiments";

type Plan = ExperimentStoryLessonPlan;
export type PlanStep = NonNullable<Plan["steps"]>[number];
type Block = NonNullable<PlanStep["blocks"]>[number];

export type LessonPlanView = {
  objectives: NonNullable<Plan["lesson_plan_objectives"]>;
  references: string[];
  showObjectives: boolean;
  showReferences: boolean;
  showSteps: boolean;
  steps: PlanStep[];
};

/** Which parts of the authored plan have anything to show. */
export function lessonPlanView(plan: Plan): LessonPlanView {
  const objectives = plan.lesson_plan_objectives ?? [];
  const references = plan.references ?? [];
  const steps = plan.steps ?? [];
  return {
    objectives,
    showObjectives: objectives.length > 0,
    references,
    showReferences: references.length > 0,
    steps,
    showSteps: steps.length > 0,
  };
}

export type StepBlock = { block: Block; key: string; };

/** A step's blocks, each with a stable key: its own id when it has one, else its place in the step. */
export function stepBlocks(step: PlanStep): StepBlock[] {
  return (step.blocks ?? []).map((block, index) => ({
    key: block.id ?? `${step.step_id}-${index}`,
    block,
  }));
}
