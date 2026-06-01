import { apiFetch } from "@/shared/api/client";

/** Discrete self-report scale for survey signals. */
export type SignalLevel = "low" | "medium" | "high";

/** One assessment item served to the student (question text only — no answer). */
export type ExitAssessmentItem = {
  item_id: string | null;
  type: string | null;
  question: string | null;
};

/** A lesson objective with its assessment items. */
export type ExitAssessmentObjective = {
  lesson_objective_id: string;
  objective_text: string | null;
  items: ExitAssessmentItem[];
};

/** The lesson's per-objective assessment, returned by the questions endpoint. */
export type ExitAssessmentQuestions = {
  plan_version_id: string;
  subject?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  objectives: ExitAssessmentObjective[];
};

/** One graded item response in a submission. */
export type ExitAssessmentItemResponse = {
  lesson_objective_id: string;
  item_id?: string | null;
  is_correct: boolean;
  misconception_code?: string | null;
};

/** Per-objective post-class survey signal. */
export type ExitAssessmentObjectiveSurvey = {
  lesson_objective_id: string;
  confidence?: SignalLevel | null;
  perceived_difficulty?: SignalLevel | null;
};

/** Body for submitting a graded exit assessment. */
export type ExitAssessmentSubmitRequest = {
  student_id: string;
  plan_version_id: string;
  item_responses: ExitAssessmentItemResponse[];
  survey: ExitAssessmentObjectiveSurvey[];
};

/** Response from submitting an exit assessment. */
export type ExitAssessmentSubmitResponse = {
  diagnostic_id: string;
  student_id: string;
  plan_version_id: string;
};

/** A lesson-plan version summary, used for lesson selection. */
export type LessonVersionSummary = {
  plan_id: string;
  version_id: string;
  session_id: string;
  subject: string;
  track: string;
  grade: string;
  term?: string | null;
  week?: number | null;
};

/** Result of creating a learner-level review-pack plan. */
export type CreatedPlan = { artefact_plan_id: string };

/** Result of a (synchronous) review-pack build job. */
export type CreatedBuildJob = {
  artefact_build_job_id: string;
  status: string;
  artefact_id?: string | null;
};

const REVIEW_PACK = "/artefacts/post-class-review-packs";

/** List lesson-plan versions for a grade/subject (lesson selection). */
export const listLessons = (grade?: string, subject?: string) => {
  const params = new URLSearchParams();
  if (grade) params.set("grade", grade);
  if (subject) params.set("subject", subject);
  params.set("limit", "100");
  return apiFetch<LessonVersionSummary[]>(`/artefacts/lesson-plans?${params.toString()}`);
};

/** Fetch the lesson's per-objective assessment items (no answers). */
export const getExitAssessmentQuestions = (planVersionId: string) =>
  apiFetch<ExitAssessmentQuestions>(
    `/assessments/exit-assessment/${encodeURIComponent(planVersionId)}/questions`
  );

/** Submit graded responses; the server scores them into the diagnostic. */
export const submitExitAssessment = (body: ExitAssessmentSubmitRequest) =>
  apiFetch<ExitAssessmentSubmitResponse>("/assessments/exit-assessment", {
    method: "POST",
    body: JSON.stringify(body),
  });

/** Create the learner-level review-pack plan from a diagnostic. */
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

/** Run the review-pack build synchronously so the pack is ready immediately. */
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
