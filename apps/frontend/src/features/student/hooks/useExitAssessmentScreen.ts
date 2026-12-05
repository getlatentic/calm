import { resolveExitAssessmentView } from "../lib/exitAssessmentView";
import { useExitAssessment } from "./useExitAssessment";

/** The exit assessment with what its screen draws from it: the lessons, the numbered objectives and which part shows. */
export function useExitAssessmentScreen(studentId: string | null, preselectedLesson: string | null) {
  const assessment = useExitAssessment(studentId, preselectedLesson);
  const { lessonsQuery, questionsQuery, objectives } = assessment;
  const view = resolveExitAssessmentView({
    step: assessment.step,
    phase: assessment.phase,
    hasItems: assessment.hasItems,
    isCheckingSubmission: assessment.isCheckingSubmission,
    questionsLoading: questionsQuery.isLoading,
    questionsFailed: questionsQuery.isError,
    questionsLoaded: questionsQuery.isSuccess,
    hasError: assessment.hasError,
    isSubmitting: assessment.isSubmitting,
    isSubmittingSurvey: assessment.isSubmittingSurvey,
    surveyComplete: assessment.surveyComplete,
  });

  return {
    ...assessment,
    lessons: lessonsQuery.data ?? [],
    numbered: objectives.map((objective, index) => ({ objective, index, number: index + 1 })),
    view,
  };
}
