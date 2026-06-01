/**
 * Types for the student diagnostic + survey capture flow.
 *
 * The capture produces an exit-ticket submission whose `results` payload is the
 * objective-indexed shape the backend `LearnerStateService` consumes (per-objective
 * score/max_score + confidence/difficulty/misconception), which in turn drives P1
 * personalisation.
 */

/** A lesson objective the student self-assesses against. */
export type CaptureObjective = {
  lessonObjectiveId: string;
  objectiveText: string;
};

/** The minimal pack/lesson context the capture page renders against. */
export type CaptureLessonContext = {
  artefactId: string;
  planVersionId: string;
  subject: string | null;
  subtopic: string | null;
  objectives: CaptureObjective[];
};

/** Self-assessed confidence per objective (maps to a 0..maxScore mastery signal). */
export type ObjectiveConfidence = "low" | "medium" | "high";

/** One per-objective diagnostic answer captured from the student. */
export type ObjectiveResponse = {
  lessonObjectiveId: string;
  confidence: ObjectiveConfidence;
  perceivedDifficulty: "low" | "medium" | "high";
};

/** Lesson-level survey answers (preferences + overall reflection). */
export type SurveyResponse = {
  overallConfidence: ObjectiveConfidence;
  pacePreference: "slow" | "moderate" | "fast";
  notes?: string;
};

/** The exit-ticket submission request body (matches the backend contract). */
export type ExitTicketSubmissionRequest = {
  student_id: string;
  plan_version_id: string;
  results: Record<string, unknown>;
  diagnostic_id?: string;
};

/** The exit-ticket submission response. */
export type ExitTicketSubmissionResponse = {
  diagnostic_id: string;
  student_id: string;
  plan_version_id: string;
  created_at: string | null;
};
