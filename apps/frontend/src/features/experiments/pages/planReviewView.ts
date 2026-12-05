export type PlanReviewView<Plan> =
  | { kind: "loading" }
  | { kind: "editing"; plan: Plan }
  | { kind: "reviewing"; plan: Plan };

/** Which one thing the plan review shows: the loading line, the hand editor, or the plan with its actions. */
export function resolvePlanReview<Plan>(plan: Plan | null | undefined, editing: boolean): PlanReviewView<NonNullable<Plan>> {
  if (!plan) return { kind: "loading" };
  return editing ? { kind: "editing", plan } : { kind: "reviewing", plan };
}

/** The requirements to list under the plan: none once the teacher has accepted it. */
export function unmetRequirementsToShow(
  unmet: readonly string[] | null | undefined,
  isAccepted: boolean,
): readonly string[] {
  return isAccepted ? [] : (unmet ?? []);
}
