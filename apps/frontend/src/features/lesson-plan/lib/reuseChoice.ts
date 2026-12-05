import type {
  CurriculumChoice,
  LessonPlanReuseResult,
  PlanReuseResult,
  PlanSource,
  UnmappedObjective,
} from "../api/reusePlan";

export type PendingChoice = {
  unmapped: UnmappedObjective[];
  choices: CurriculumChoice[];
};

/** The curriculum choices still to make after reusing a plan, or null when there are none. */
export function pendingChoiceOf(
  result: PlanReuseResult | LessonPlanReuseResult | undefined,
): PendingChoice | null {
  return result?.status === "needs_curriculum_choice" ? result : null;
}

/** Whether the plan can be reused: a source is chosen and every objective that needs a choice has one. */
export function reuseIsReady(
  source: PlanSource | null,
  pending: PendingChoice | null,
  chosen: Record<string, string>,
): boolean {
  if (source === null) return false;
  if (pending === null) return true;
  return pending.unmapped.every(
    (objective) => chosen[objective.lesson_objective_id],
  );
}

/** What a failed reuse says to the teacher. */
export const reuseErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong.";
