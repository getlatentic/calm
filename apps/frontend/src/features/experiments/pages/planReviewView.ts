export type PlanReviewView<Plan> =
  { kind: "editing"; plan: Plan } | { kind: "loading" } | { kind: "reviewing"; plan: Plan };

/** Which one thing the plan review shows: the loading line, the hand editor, or the plan with its actions. */
export function resolvePlanReview<Plan>(
  plan: null | Plan | undefined,
  editing: boolean,
): PlanReviewView<NonNullable<Plan>> {
  if (!plan) {
    return { kind: "loading" };
  }
  return editing ? { kind: "editing", plan } : { kind: "reviewing", plan };
}

/** The requirements to list under the plan: none once the teacher has accepted it. */
export function unmetRequirementsToShow(
  unmet: null | readonly string[] | undefined,
  isAccepted: boolean,
): readonly string[] {
  return isAccepted ? [] : (unmet ?? []);
}
