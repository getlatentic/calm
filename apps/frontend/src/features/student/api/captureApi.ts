/**
 * Pure async fetchers for the student graded-assessment flow (no hooks, no JSX).
 *
 * Loads the assessment questions for a lesson, generates them on demand if a
 * teacher hasn't yet, and submits the student's answers for grading.
 */

import { apiFetch } from "@/shared/api/client";
import type {
  AssessmentView,
  GradeAssessmentRequest,
  GradeAssessmentResponse,
} from "@/features/student/types/capture";

/** Fetch the student-facing assessment (questions + options, no correct answers). */
export async function fetchAssessment(planVersionId: string): Promise<AssessmentView> {
  return apiFetch<AssessmentView>(
    `/assessments/items?plan_version_id=${encodeURIComponent(planVersionId)}`
  );
}

/** Generate the graded MCQ items for a lesson (idempotent on the server). */
export async function generateAssessment(planVersionId: string): Promise<void> {
  await apiFetch<{ plan_version_id: string; item_count: number }>(
    "/assessments/items/generate",
    {
      method: "POST",
      body: JSON.stringify({ plan_version_id: planVersionId, items_per_objective: 2 }),
    }
  );
}

/** Submit the student's answers for grading -> per-objective mastery. */
export async function gradeAssessment(
  request: GradeAssessmentRequest
): Promise<GradeAssessmentResponse> {
  return apiFetch<GradeAssessmentResponse>("/assessments/grade", {
    method: "POST",
    body: JSON.stringify(request),
  });
}
