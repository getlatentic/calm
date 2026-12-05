import type { ExitAssessmentPhase, ExitAssessmentStep } from "@/features/student/hooks/useExitAssessment";

export type ExitAssessmentViewInput = {
  step: ExitAssessmentStep;
  phase: ExitAssessmentPhase;
  hasItems: boolean;
  isCheckingSubmission: boolean;
  questionsLoading: boolean;
  questionsFailed: boolean;
  questionsLoaded: boolean;
  hasError: boolean;
  isSubmitting: boolean;
  isSubmittingSurvey: boolean;
  surveyComplete: boolean;
};

export type ExitAssessmentView = {
  showLessonPicker: boolean;
  showAssess: boolean;
  showLoading: boolean;
  showNotReleased: boolean;
  showNoItems: boolean;
  showQuestions: boolean;
  submitLabel: string;
  showSurvey: boolean;
  surveyDisabled: boolean;
  surveyLabel: string;
  showSurveyHint: boolean;
  showDone: boolean;
  showError: boolean;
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
