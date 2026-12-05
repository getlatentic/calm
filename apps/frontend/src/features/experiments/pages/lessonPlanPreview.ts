import type { ExperimentDetail } from "../lib/experiments";

export type LessonPlanPreviewView<Plan> =
  | { kind: "loading" }
  | { kind: "noExperiment" }
  | { kind: "noPlan" }
  | { kind: "planFailed"; planVersionId: string }
  | { kind: "ready"; plan: Plan; planVersionId: string };

type LessonPlanPreviewInput<Plan> = {
  experiment: ExperimentDetail | undefined;
  loading: boolean;
  plan: Plan | undefined;
  planFailed: boolean;
  planVersionId: null | string | undefined;
};

/** Which one thing the read-only lesson plan page shows. */
export function resolveLessonPlanPreview<Plan>(input: LessonPlanPreviewInput<Plan>): LessonPlanPreviewView<Plan> {
  const { planVersionId, plan } = input;
  if (input.loading) {
    return { kind: "loading" };
  }
  if (!input.experiment) {
    return { kind: "noExperiment" };
  }
  if (!planVersionId) {
    return { kind: "noPlan" };
  }
  if (input.planFailed || !plan) {
    return { kind: "planFailed", planVersionId };
  }
  return { kind: "ready", planVersionId, plan };
}
