import type { ExitAssessmentObjective, SurveyScale } from "@/features/student/api/exitAssessment";

/** Wizard step for the exit-assessment flow. */
export type ExitAssessmentStep = "assess" | "select";

/** Sub-phase within "assess": test first, survey only after the score is in. */
export type ExitAssessmentPhase = "done" | "questions" | "survey";

/** Per-item selected option (react-hook-form field). */
export type AssessmentAnswerField = {
  item_id: string;
  lesson_objective_id: string;
  selected_option: string;
};

/** Per-objective survey (react-hook-form field): 1-5 per the learner-model spec. */
type AssessmentSurveyField = {
  confidence: null | SurveyScale;
  lesson_objective_id: string;
  perceived_difficulty: null | SurveyScale;
};

/** The full react-hook-form value shape. */
export type AssessmentFormValues = {
  answers: AssessmentAnswerField[];
  /** Session-level Interest + Affect (asked once for the whole session). */
  session: { affect: null | SurveyScale; interest: null | SurveyScale };
  survey: AssessmentSurveyField[];
};

export type AnswerTally = { answered: number; total: number };

/** The form before the student has touched it: every item unanswered, every survey question open. */
export function emptyFormValues(objectives: readonly ExitAssessmentObjective[]): AssessmentFormValues {
  return {
    answers: objectives.flatMap((objective) =>
      objective.items.map((item) => ({
        item_id: item.item_id,
        lesson_objective_id: objective.lesson_objective_id,
        selected_option: "",
      })),
    ),
    survey: objectives.map((objective) => ({
      lesson_objective_id: objective.lesson_objective_id,
      confidence: null,
      perceived_difficulty: null,
    })),
    session: { interest: null, affect: null },
  };
}

/** Where each objective's first answer sits in the form's flat answer list. */
export function itemOffsetsOf(objectives: readonly ExitAssessmentObjective[]): number[] {
  return objectives.map((_, index) =>
    objectives.slice(0, index).reduce((total, objective) => total + objective.items.length, 0),
  );
}

/** How many of each objective's questions have an answer. */
export function answeredByObjectiveOf(answers: readonly AssessmentAnswerField[]): Record<string, AnswerTally> {
  const objectiveIds = [...new Set(answers.map((answer) => answer.lesson_objective_id))];
  return Object.fromEntries(
    objectiveIds.map((id) => {
      const rows = answers.filter((answer) => answer.lesson_objective_id === id);
      return [id, { answered: rows.filter((answer) => answer.selected_option).length, total: rows.length }];
    }),
  );
}

type PhaseInput = {
  /** The diagnostic was found from an earlier visit, not made in this one. */
  alreadySubmitted: boolean;
  diagnosticId: null | string;
  surveyDone: boolean;
  surveyPending: boolean;
};

/**
 * Questions -> (answers graded) -> survey -> done. The survey only appears after the score is
 * submitted so it can't colour how students answer.
 */
export function assessmentPhase({
  diagnosticId,
  surveyDone,
  alreadySubmitted,
  surveyPending,
}: PhaseInput): ExitAssessmentPhase {
  if (!diagnosticId) {
    return "questions";
  }
  return surveyDone || (alreadySubmitted && !surveyPending) ? "done" : "survey";
}

type EarlierSubmission = { diagnostic_id: string; plan_version_id: string; survey_pending?: boolean };

/** Which diagnostic the flow is on: the one just graded, else the one an earlier visit left for this lesson. */
export function resolveDiagnostic(
  submissions: readonly EarlierSubmission[] | undefined,
  planVersionId: null | string,
  gradedId: null | string,
): { alreadySubmitted: boolean; diagnosticId: null | string; surveyPending: boolean } {
  const earlier = submissions?.find((row) => row.plan_version_id === planVersionId);
  return {
    diagnosticId: gradedId ?? earlier?.diagnostic_id ?? null,
    alreadySubmitted: !gradedId && Boolean(earlier),
    surveyPending: earlier?.survey_pending ?? false,
  };
}
