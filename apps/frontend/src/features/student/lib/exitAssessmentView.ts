import type { ExitAssessmentPhase, ExitAssessmentStep } from "@/features/student/hooks/useExitAssessment";

export type ExitAssessmentViewInput = {
  hasError: boolean;
  hasItems: boolean;
  isCheckingSubmission: boolean;
  isSubmitting: boolean;
  isSubmittingSurvey: boolean;
  phase: ExitAssessmentPhase;
  questionsFailed: boolean;
  questionsLoaded: boolean;
  questionsLoading: boolean;
  step: ExitAssessmentStep;
  surveyComplete: boolean;
};

export type ExitAssessmentView = {
  showAssess: boolean;
  showDone: boolean;
  showError: boolean;
  showLessonPicker: boolean;
  showLoading: boolean;
  showNoItems: boolean;
  showNotReleased: boolean;
  showQuestions: boolean;
  showSurvey: boolean;
  showSurveyHint: boolean;
  submitLabel: string;
  surveyDisabled: boolean;
  surveyLabel: string;
};

/** Which parts of the exit-assessment page show, and what its buttons say, for the wizard's current state. */
export function resolveExitAssessmentView(input: ExitAssessmentViewInput): ExitAssessmentView {
  return {
    showLessonPicker: input.step === "select",
    showAssess: input.step === "assess",
    showLoading: input.questionsLoading,
    showNotReleased: input.questionsFailed,
    showNoItems: input.questionsLoaded && !input.hasItems,
    showQuestions: input.hasItems && !input.isCheckingSubmission && input.phase === "questions",
    submitLabel: input.isSubmitting ? "Submitting…" : "Submit my answers",
    showSurvey: input.phase === "survey",
    surveyDisabled: input.isSubmittingSurvey || !input.surveyComplete,
    surveyLabel: input.isSubmittingSurvey ? "Sending…" : "Send my survey",
    showSurveyHint: !input.surveyComplete,
    showDone: input.phase === "done",
    showError: input.hasError,
  };
}
