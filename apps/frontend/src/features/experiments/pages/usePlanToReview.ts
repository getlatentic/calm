import { useQuery } from "@tanstack/react-query";

import type { PlanGenerationResponse } from "@/features/lesson-plan/hooks/usePlanGenerator";

import { apiFetch } from "@/shared/api/client";

import { useExperimentSummary } from "../hooks/useExperiments";
import { lessonHeading, type LessonHeading } from "../lib/lessonHeading";

export type PlanToReview =
  | { heading: LessonHeading; isAccepted: boolean; kind: "ready"; planId: null | string }
  | { kind: "loading" }
  | { kind: "no-draft" }
  | { kind: "not-found" };

/** Which one thing the review page shows for a lesson: the draft plan bound to its experiment. */
export function usePlanToReview(experimentId: string): PlanToReview {
  const experimentQuery = useExperimentSummary(experimentId);
  const experiment = experimentQuery.data;
  const planVersionId = experiment?.plan_version_id ?? null;

  // The plan id keys the cache that the revision chat writes revised versions to.
  const resolveQuery = useQuery({
    queryKey: ["plan", planVersionId],
    queryFn: () => apiFetch<PlanGenerationResponse>(`/artefacts/lesson-plans/${planVersionId}`),
    enabled: Boolean(planVersionId),
  });

  if (experimentQuery.isLoading) {
    return { kind: "loading" };
  }
  if (!experiment) {
    return { kind: "not-found" };
  }
  if (!planVersionId) {
    return { kind: "no-draft" };
  }
  return {
    kind: "ready",
    heading: lessonHeading(experiment),
    planId: resolveQuery.data?.plan_id ?? null,
    isAccepted: Boolean(experiment.baseline_approved_by),
  };
}
