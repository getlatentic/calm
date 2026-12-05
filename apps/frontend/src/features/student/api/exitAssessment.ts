import { apiFetch } from "@/shared/api/client";

/** Discrete self-report scale for survey signals (legacy 3-bucket). */
export type SignalLevel = "high" | "low" | "medium";

/** Canonical 1-5 survey answer (learner-model spec: values in {1..5}). */
export type SurveyScale = 1 | 2 | 3 | 4 | 5;

/** One MCQ item served to the student (stem + options only — no answer/tags). */
export type ExitAssessmentItem = {
  difficulty?: null | string;
  item_id: string;
  options: Record<string, string>;
  stem: string;
};

/** A lesson objective with its MCQ items. */
export type ExitAssessmentObjective = {
  items: ExitAssessmentItem[];
  lesson_objective_id: string;
  objective_text: null | string;
};

/** The lesson's per-objective MCQ assessment. */
export type ExitAssessmentQuestions = {
  objectives: ExitAssessmentObjective[];
  plan_version_id: string;
  subject?: null | string;
  subtopic?: null | string;
  topic?: null | string;
};

/** One MCQ answer: the option key the student selected. */
export type ExitAssessmentAnswer = {
  item_id: string;
  selected_option: string;
};

/** Per-objective post-class survey: Confidence + Difficulty, 1-5. */
export type ExitAssessmentObjectiveSurvey = {
  confidence?: null | SurveyScale;
  lesson_objective_id: string;
  perceived_difficulty?: null | SurveyScale;
};

/** Session-level survey: Interest + Affect, asked once for the whole session. */
export type ExitAssessmentSessionSurvey = {
  affect?: null | SurveyScale;
  interest?: null | SurveyScale;
};

/** Body for submitting MCQ answers (graded server-side). */
export type ExitAssessmentSubmitRequest = {
  answers: ExitAssessmentAnswer[];
  plan_version_id: string;
  session_survey?: ExitAssessmentSessionSurvey | null;
  student_id: string;
  survey: ExitAssessmentObjectiveSurvey[];
  /** Two-step flow: true defers pack generation until the survey is attached. */
  survey_pending?: boolean;
};

/** Body for attaching the post-class survey to a graded diagnostic (step 2). */
export type ExitAssessmentSurveyAttachRequest = {
  session_survey?: ExitAssessmentSessionSurvey | null;
  survey: ExitAssessmentObjectiveSurvey[];
};

/** Response from submitting an exit assessment. */
export type ExitAssessmentSubmitResponse = {
  diagnostic_id: string;
  plan_version_id: string;
  student_id: string;
};

/** A lesson-plan version summary, used for lesson selection. */
export type LessonVersionSummary = {
  grade: string;
  plan_id: string;
  session_id: string;
  status?: null | string;
  subject: string;
  subtopic?: null | string;
  term?: null | string;
  topic?: null | string;
  track: string;
  version_id: string;
  week?: null | number;
};

const EXIT = "/assessments/exit-assessment";

/** One exit-assessment a student has submitted (per-lesson status signal). */
export type ExitAssessmentSubmissionRow = {
  created_at?: null | string;
  diagnostic_id: string;
  plan_version_id: string;
  student_id: string;
  /** The answers are in and the survey is still to come. */
  survey_pending?: boolean;
};

/** The exit-assessments a student has submitted (which lessons are done). */
export const listSubmissions = (studentId: string) =>
  apiFetch<ExitAssessmentSubmissionRow[]>(
    `${EXIT}/submissions?student_id=${encodeURIComponent(studentId)}`
  );

/** Status-only view of a learner's packs (pending vs approved), no manifest content. */
export type ReviewPackStatusRow = {
  plan_version_id: string;
  review_status: string;
};

/** A learner's pack statuses across lessons — distinguishes generating vs awaiting review. */
export const listPackStatuses = (studentId: string) =>
  apiFetch<ReviewPackStatusRow[]>(
    `/artefacts/post-class-review-packs/statuses?learner_id=${encodeURIComponent(studentId)}`
  );

/** Per-lesson assessment state: created + whether the teacher has released it. */
export type AssessmentStatusRow = {
  has_assessment: boolean;
  plan_version_id: string;
  released: boolean;
};

/** Which of the given lessons have an assessment that's been released to students. */
export const listAssessmentStatus = (planVersionIds: string[]) => {
  if (planVersionIds.length === 0) return Promise.resolve<AssessmentStatusRow[]>([]);
  const params = new URLSearchParams(planVersionIds.map((id) => ["plan_version_ids", id]));
  return apiFetch<AssessmentStatusRow[]>(`${EXIT}/status?${params.toString()}`);
};

/** The lessons taught to the signed-in student's own class (lesson selection). */
export const listMyClassLessons = () =>
  apiFetch<LessonVersionSummary[]>("/artefacts/lesson-plans/for-my-class");

/** Fetch the lesson's per-objective MCQ items (no answers). */
export const getExitAssessmentQuestions = (planVersionId: string) =>
  apiFetch<ExitAssessmentQuestions>(`${EXIT}/${encodeURIComponent(planVersionId)}/questions`);

/** Submit selected options; the server grades them into the diagnostic. */
export const submitExitAssessment = (body: ExitAssessmentSubmitRequest) =>
  apiFetch<ExitAssessmentSubmitResponse>(EXIT, {
    method: "POST",
    body: JSON.stringify(body),
  });

/** Attach the post-class survey to the graded diagnostic (triggers pack gen). */
export const attachExitAssessmentSurvey = (
  diagnosticId: string,
  body: ExitAssessmentSurveyAttachRequest
) =>
  apiFetch<ExitAssessmentSubmitResponse>(
    `${EXIT}/${encodeURIComponent(diagnosticId)}/survey`,
    { method: "POST", body: JSON.stringify(body) }
  );
