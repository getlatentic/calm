/**
 * Types for the student graded-assessment + survey capture flow.
 *
 * The student answers real multiple-choice questions (the exit-ticket assessment);
 * grading produces per-objective mastery on the server, which becomes the
 * objective-indexed learner state that drives P1 personalisation of the study pack.
 */

/** One answer option shown to the student (no correct flag). */
export type AssessmentOption = {
  key: string;
  text: string;
};

/** One assessment question (the correct answer is never sent to the client). */
export type AssessmentItem = {
  item_id: string;
  lesson_objective_id: string | null;
  objective_text: string | null;
  stem: string;
  options: AssessmentOption[];
};

/** The student-facing assessment for a lesson. */
export type AssessmentView = {
  plan_version_id: string;
  subject: string | null;
  subtopic: string | null;
  item_count: number;
  items: AssessmentItem[];
};

/** Lesson-level survey answers (preferences + reflection) folded into the result. */
export type SurveyResponse = {
  overallConfidence: "low" | "medium" | "high";
  pacePreference: "slow" | "moderate" | "fast";
  notes?: string;
};

/** A student's answer to one item. */
export type AssessmentAnswer = {
  item_id: string;
  choice: string;
};

/** The grade request body (matches the backend contract). */
export type GradeAssessmentRequest = {
  student_id: string;
  plan_version_id: string;
  answers: AssessmentAnswer[];
  survey?: Record<string, unknown>;
};

/** Per-objective grading outcome. */
export type ObjectiveScore = {
  lesson_objective_id: string;
  correct: number;
  total: number;
  mastery: number;
};

/** The grade response. */
export type GradeAssessmentResponse = {
  diagnostic_id: string;
  student_id: string;
  plan_version_id: string;
  total_correct: number;
  total_items: number;
  objective_scores: ObjectiveScore[];
};
