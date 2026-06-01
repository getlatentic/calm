/**
 * Pure transforms for the student capture flow (no React).
 *
 * Converts the student's self-assessment + survey answers into the objective-indexed
 * `results` payload the backend `LearnerStateService` consumes: each objective gets a
 * score/max_score derived from self-reported confidence, plus confidence and
 * perceived difficulty. Keeping this pure makes the mapping testable and auditable.
 */

import type {
  CaptureLessonContext,
  ObjectiveResponse,
  SurveyResponse,
} from "@/features/student/types/capture";

/** Max score each objective is graded out of (a fixed scale for self-assessment). */
export const OBJECTIVE_MAX_SCORE = 4;

/** Confidence -> 0..OBJECTIVE_MAX_SCORE mastery score (low<0.50, medium<0.75, high>=0.75 band). */
export function confidenceToScore(confidence: ObjectiveResponse["confidence"]): number {
  switch (confidence) {
    case "low":
      return 1; // 0.25 -> remediate
    case "medium":
      return 2; // 0.50 -> reinforce
    case "high":
      return 4; // 1.00 -> extend
    default:
      return 2;
  }
}

/**
 * Build the exit-ticket `results` payload in the objective-indexed shape.
 *
 * The `objectives` array is what `LearnerStateService` reads to derive one
 * `ObjectiveLearnerState` per lesson objective; `survey` carries the lesson-level
 * preferences/reflection for provenance and future use.
 */
export function buildExitTicketResults(params: {
  lesson: CaptureLessonContext;
  objectiveResponses: ObjectiveResponse[];
  survey: SurveyResponse;
}): Record<string, unknown> {
  const { objectiveResponses, survey } = params;
  return {
    objectives: objectiveResponses.map((response) => ({
      lesson_objective_id: response.lessonObjectiveId,
      score: confidenceToScore(response.confidence),
      max_score: OBJECTIVE_MAX_SCORE,
      confidence: response.confidence,
      perceived_difficulty: response.perceivedDifficulty,
    })),
    survey: {
      overall_confidence: survey.overallConfidence,
      pace_preference: survey.pacePreference,
      notes: survey.notes ?? "",
    },
    source: "student_capture",
  };
}

/** Whether every objective has been answered (gate for submission). */
export function isCaptureComplete(
  lesson: CaptureLessonContext,
  objectiveResponses: ObjectiveResponse[]
): boolean {
  if (lesson.objectives.length === 0) {
    return false;
  }
  const answered = new Set(objectiveResponses.map((r) => r.lessonObjectiveId));
  return lesson.objectives.every((objective) => answered.has(objective.lessonObjectiveId));
}
