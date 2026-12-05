import { skipToken, useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useForm, type UseFormReturn, useWatch } from "react-hook-form";

import {
  attachExitAssessmentSurvey,
  getExitAssessmentQuestions,
  listMyClassLessons,
  listSubmissions,
  submitExitAssessment,
} from "@/features/student/api/exitAssessment";
import {
  answeredByObjectiveOf,
  type AssessmentFormValues,
  assessmentPhase,
  emptyFormValues,
  type ExitAssessmentStep,
  itemOffsetsOf,
  resolveDiagnostic,
} from "@/features/student/lib/exitAssessmentForm";
import { isSurveyComplete } from "@/features/student/lib/surveyCompletion";

export type {
  AssessmentFormValues,
  ExitAssessmentPhase,
  ExitAssessmentStep,
} from "@/features/student/lib/exitAssessmentForm";

const NO_SURVEY = { interest: null, affect: null };

/** The lessons to pick from, the chosen lesson's questions, and this student's earlier submissions. */
function useAssessmentQueries(studentId: null | string, step: ExitAssessmentStep, planVersionId: null | string) {
  const lessonsQuery = useQuery({
    queryKey: ["exitAssessmentLessons", studentId],
    queryFn: listMyClassLessons,
    enabled: Boolean(studentId) && step === "select",
  });
  const questionsQuery = useQuery({
    queryKey: ["exitAssessmentQuestions", planVersionId],
    queryFn: planVersionId ? () => getExitAssessmentQuestions(planVersionId) : skipToken,
    enabled: step === "assess",
  });
  // A student who already answered comes back to the survey, or to the finished screen.
  const submissionsQuery = useQuery({
    queryKey: ["studentSubmissions", studentId],
    queryFn: studentId ? () => listSubmissions(studentId) : skipToken,
    enabled: Boolean(planVersionId) && step === "assess",
  });
  return { lessonsQuery, questionsQuery, submissionsQuery };
}

/** The react-hook-form for the answers and survey, with what the screen derives from its values. */
function useAssessmentForm(objectives: Parameters<typeof emptyFormValues>[0]) {
  const formValues = useMemo(() => emptyFormValues(objectives), [objectives]);
  const form = useForm<AssessmentFormValues>({ values: formValues });
  const itemOffsets = useMemo(() => itemOffsetsOf(objectives), [objectives]);
  // The watched fields are undefined until the form has taken its values.
  const watchedAnswers = useWatch({ control: form.control, name: "answers" }) as
    AssessmentFormValues["answers"] | undefined;
  const answeredByObjective = useMemo(() => answeredByObjectiveOf(watchedAnswers ?? []), [watchedAnswers]);
  const [watchedSurvey, watchedSession] = useWatch({
    control: form.control,
    name: ["survey", "session"],
  }) as [AssessmentFormValues["survey"] | undefined, AssessmentFormValues["session"] | undefined];
  const surveyComplete = isSurveyComplete({ survey: watchedSurvey ?? [], session: watchedSession ?? NO_SURVEY });
  return { form, itemOffsets, answeredByObjective, surveyComplete };
}

function present<T>(value: null | T, what: string): T {
  if (value === null) {
    throw new Error(`Cannot submit without ${what}`);
  }
  return value;
}

type SubmitIds = { diagnosticId: null | string; planVersionId: null | string; studentId: null | string };

/**
 * Step 1 grades the answers at once and the survey screen follows (survey_pending defers pack
 * generation). Step 2 attaches the post-class survey, which completes the evidence; the backend then
 * generates the student's pack as a pending artefact for teacher review.
 */
function useAssessmentSubmit(
  form: UseFormReturn<AssessmentFormValues>,
  ids: SubmitIds,
  onGraded: (diagnosticId: string) => void,
  onSurveyDone: () => void,
) {
  const submitMutation = useMutation({
    mutationFn: () =>
      submitExitAssessment({
        student_id: present(ids.studentId, "a student"),
        plan_version_id: present(ids.planVersionId, "a lesson"),
        answers: form.getValues().answers.filter((answer) => answer.selected_option),
        survey: [],
        survey_pending: true,
      }),
    onSuccess: (data) => onGraded(data.diagnostic_id),
  });
  const surveyMutation = useMutation({
    mutationFn: () => {
      const values = form.getValues();
      return attachExitAssessmentSurvey(present(ids.diagnosticId, "a graded assessment"), {
        survey: values.survey,
        session_survey: values.session,
      });
    },
    onSuccess: onSurveyDone,
  });
  return { submitMutation, surveyMutation };
}

/** The wizard's step and chosen lesson: a lesson known up front skips the picker. */
function useLessonChoice(initialPlanVersionId: null | string | undefined) {
  const [step, setStep] = useState<ExitAssessmentStep>(initialPlanVersionId ? "assess" : "select");
  const [planVersionId, setPlanVersionId] = useState<null | string>(initialPlanVersionId ?? null);
  const selectLesson = (versionId: string) => {
    setPlanVersionId(versionId);
    setStep("assess");
  };
  return { step, planVersionId, selectLesson };
}

/**
 * Glue hook for the student MCQ exit-assessment: lesson + question queries, a
 * react-hook-form for the selected options + survey, diagnostic generation (if
 * the lesson has no items yet), submission (graded server-side), and pack
 * generation. UI/wizard state uses local state; form inputs use react-hook-form.
 */
export const useExitAssessment = (studentId: null | string, initialPlanVersionId?: null | string) => {
  const { step, planVersionId, selectLesson } = useLessonChoice(initialPlanVersionId);
  const [gradedId, setGradedId] = useState<null | string>(null);
  const [surveyDone, setSurveyDone] = useState(false);

  const { lessonsQuery, questionsQuery, submissionsQuery } = useAssessmentQueries(studentId, step, planVersionId);
  const { diagnosticId, alreadySubmitted, surveyPending } = resolveDiagnostic(
    submissionsQuery.data,
    planVersionId,
    gradedId,
  );
  const objectives = useMemo(() => questionsQuery.data?.objectives ?? [], [questionsQuery.data]);
  const { form, itemOffsets, answeredByObjective, surveyComplete } = useAssessmentForm(objectives);
  const { submitMutation, surveyMutation } = useAssessmentSubmit(
    form,
    { studentId, planVersionId, diagnosticId },
    setGradedId,
    () => setSurveyDone(true),
  );

  return {
    step,
    phase: assessmentPhase({ diagnosticId, surveyDone, alreadySubmitted, surveyPending }),
    objectives,
    hasItems: objectives.some((objective) => objective.items.length > 0),
    itemOffsets,
    form,
    lessonsQuery,
    questionsQuery,
    answeredByObjective,
    diagnosticId,
    alreadySubmitted,
    isCheckingSubmission: submissionsQuery.isLoading,
    selectLesson,
    submit: submitMutation.mutate,
    isSubmitting: submitMutation.isPending,
    submitSurvey: surveyMutation.mutate,
    isSubmittingSurvey: surveyMutation.isPending,
    surveyComplete,
    hasError: submitMutation.isError || surveyMutation.isError,
  };
};
