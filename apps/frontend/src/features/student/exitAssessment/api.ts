import { apiFetch } from "@/shared/api/client";

import type {
  CreatedBuildJob,
  CreatedPlan,
  ExitAssessmentQuestions,
  ExitAssessmentSubmitRequest,
  ExitAssessmentSubmitResponse,
  LessonVersionSummary,
} from "./types";

const REVIEW_PACK = "/artefacts/post-class-review-packs";

export const listLessons = (grade?: string, subject?: string) => {
  const params = new URLSearchParams();
  if (grade) params.set("grade", grade);
  if (subject) params.set("subject", subject);
  params.set("limit", "100");
  return apiFetch<LessonVersionSummary[]>(`/artefacts/lesson-plans?${params.toString()}`);
};

export const getExitAssessmentQuestions = (planVersionId: string) =>
  apiFetch<ExitAssessmentQuestions>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/questions`
  );

export const submitExitAssessment = (body: ExitAssessmentSubmitRequest) =>
  apiFetch<ExitAssessmentSubmitResponse>("/assessments/exit-assessment", {
    method: "POST",
    body: JSON.stringify(body),
  });

// "Generate my study pack": create the learner-level plan from the diagnostic,
// then run the build synchronously so the personalised pack is ready immediately.
export const createLearnerPlan = (
  learnerId: string,
  planVersionId: string,
  diagnosticId: string
) =>
  apiFetch<CreatedPlan>(`${REVIEW_PACK}/plans`, {
    method: "POST",
    body: JSON.stringify({
      learner_id: learnerId,
      plan_version_id: planVersionId,
      diagnostic_id: diagnosticId,
    }),
  });

export const createBuildJob = (planVersionId: string, artefactPlanId: string) =>
  apiFetch<CreatedBuildJob>(`${REVIEW_PACK}/jobs`, {
    method: "POST",
    body: JSON.stringify({
      plan_version_id: planVersionId,
      artefact_plan_id: artefactPlanId,
      run_sync: true,
      allow_unapproved: true,
    }),
  });
