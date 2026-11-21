import type { LessonStepStructured } from "@calm/react";

import { totalMinutes } from "@/features/lesson-plan/lib/planSummary";

type PlanShape = {
  steps: LessonStepStructured[];
  lesson_plan_objectives?: { objective_text: string }[] | null;
  curriculum_objectives?: { objective_text: string }[] | null;
};

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

function holds(plan: PlanShape): string {
  const objectives = (plan.lesson_plan_objectives?.length ? plan.lesson_plan_objectives : plan.curriculum_objectives) ?? [];
  const minutes = totalMinutes(plan.steps);
  const parts = [
    objectives.length > 0 ? counted(objectives.length, "objective", "objectives") : null,
    counted(plan.steps.length, "step", "steps"),
    minutes > 0 ? `${minutes} minutes` : null,
  ].filter(Boolean);
  return parts.join(", ");
}

/** What the agent says when it has written the plan: what it holds, in one sentence. */
export const planReadyLine = (plan: PlanShape): string =>
  `The plan is ready for you to read: ${holds(plan)}. Open it, approve it, or tell me what to change.`;

/** What the agent says of a plan already there when the chat opens. */
export const planHeldLine = (plan: PlanShape): string =>
  `It has ${holds(plan)}. Open it, approve it, or tell me what to change.`;
