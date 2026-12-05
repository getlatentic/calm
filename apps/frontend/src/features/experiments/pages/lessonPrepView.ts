import type { ExperimentSummary } from "../lib/experiments";
import { lessonHeading, type LessonHeading } from "../lib/lessonHeading";

export type LessonPrepView =
  | { kind: "loading" }
  | {
      kind: "ready";
      experiment: ExperimentSummary;
      heading: LessonHeading;
      /** The plan whose lesson note card is shown; null until the teacher has accepted the plan. */
      contentPlanVersionId: string | null;
    };

/** What the lesson preparation page shows: a placeholder, or the lesson's checklist and cards. */
export function lessonPrepView(
  experiment: ExperimentSummary | undefined,
  isLoading: boolean,
): LessonPrepView {
  if (isLoading || !experiment) return { kind: "loading" };
  const planAccepted = Boolean(experiment.plan_version_id && experiment.baseline_approved_by);
  return {
    kind: "ready",
    experiment,
    heading: lessonHeading(experiment),
    contentPlanVersionId: planAccepted ? (experiment.plan_version_id ?? null) : null,
  };
}
