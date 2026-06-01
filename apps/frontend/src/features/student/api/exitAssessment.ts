import { apiFetch } from "@/shared/api/client";

/** Discrete self-report scale for survey signals. */
export type SignalLevel = "low" | "medium" | "high";

/** One MCQ item served to the student (stem + options only — no answer/tags). */
export type ExitAssessmentItem = {
  item_id: string;
  stem: string;
  options: Record<string, string>;
  difficulty?: string | null;
};

/** A lesson objective with its MCQ items. */
export type ExitAssessmentObjective = {
  lesson_objective_id: string;
  objective_text: string | null;
  items: ExitAssessmentItem[];
};

/** The lesson's per-objective MCQ assessment. */
export type ExitAssessmentQuestions = {
  plan_version_id: string;
  subject?: string | null;
  topic?: string | null;
  subtopic?: string | null;
  objectives: ExitAssessmentObjective[];
};

/** One MCQ answer: the option key the student selected. */
export type ExitAssessmentAnswer = {
  item_id: string;
  selected_option: string;
};

/** Per-objective post-class survey (emotive state). */
export type ExitAssessmentObjectiveSurvey = {
  lesson_objective_id: string;
  confidence?: SignalLevel | null;
  perceived_difficulty?: SignalLevel | null;
};

/** Body for submitting MCQ answers (graded server-side). */
export type ExitAssessmentSubmitRequest = {
  student_id: string;
  plan_version_id: string;
  answers: ExitAssessmentAnswer[];
  survey: ExitAssessmentObjectiveSurvey[];
};

/** Response from submitting an exit assessment. */
export type ExitAssessmentSubmitResponse = {
  diagnostic_id: string;
  student_id: string;
  plan_version_id: string;
};

/** Result of generating the MCQ diagnostic for a lesson. */
export type GenerateDiagnosticResponse = {
  plan_version_id: string;
  items_written: number;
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
const EXIT = "/assessments/exit-assessment";

/** List lesson-plan versions for a grade/subject (lesson selection). */
export const listLessons = (grade?: string, subject?: string) => {
  const params = new URLSearchParams();
  if (grade) params.set("grade", grade);
  if (subject) params.set("subject", subject);
  params.set("limit", "100");
  return apiFetch<LessonVersionSummary[]>(`/artefacts/lesson-plans?${params.toString()}`);
};

/** Generate + persist the MCQ diagnostic for a lesson (idempotent). */
export const generateDiagnostic = (planVersionId: string) =>
  apiFetch<GenerateDiagnosticResponse>(
    `${EXIT}/${encodeURIComponent(planVersionId)}/generate`,
    { method: "POST" }
  );

/** Fetch the lesson's per-objective MCQ items (no answers). */
export const getExitAssessmentQuestions = (planVersionId: string) =>
  apiFetch<ExitAssessmentQuestions>(`${EXIT}/${encodeURIComponent(planVersionId)}/questions`);

/** Submit selected options; the server grades them into the diagnostic. */
export const submitExitAssessment = (body: ExitAssessmentSubmitRequest) =>
  apiFetch<ExitAssessmentSubmitResponse>(EXIT, {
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
