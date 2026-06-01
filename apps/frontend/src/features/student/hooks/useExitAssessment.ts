import { useMemo, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";

import {
  type SignalLevel,
  createBuildJob,
  createLearnerPlan,
  generateDiagnostic,
  getExitAssessmentQuestions,
  listLessons,
  submitExitAssessment,
} from "@/features/student/api/exitAssessment";

/** Wizard step for the exit-assessment flow. */
export type ExitAssessmentStep = "select" | "assess" | "generated";

/** Per-item selected option (react-hook-form field). */
export type AssessmentAnswerField = {
  item_id: string;
  lesson_objective_id: string;
  selected_option: string;
};

/** Per-objective survey (react-hook-form field). */
export type AssessmentSurveyField = {
  lesson_objective_id: string;
  confidence: SignalLevel;
  perceived_difficulty: SignalLevel;
};

/** The full react-hook-form value shape. */
export type AssessmentFormValues = {
  answers: AssessmentAnswerField[];
  survey: AssessmentSurveyField[];
};

/**
 * Glue hook for the student MCQ exit-assessment: lesson + question queries, a
 * react-hook-form for the selected options + survey, diagnostic generation (if
 * the lesson has no items yet), submission (graded server-side), and pack
 * generation. UI/wizard state uses local state; form inputs use react-hook-form.
 */
export const useExitAssessment = (studentId: string | null, grade?: string) => {
  const [step, setStep] = useState<ExitAssessmentStep>("select");
  const [planVersionId, setPlanVersionId] = useState<string | null>(null);
  const [diagnosticId, setDiagnosticId] = useState<string | null>(null);
  const [artefactId, setArtefactId] = useState<string | null>(null);

  const lessonsQuery = useQuery({
    queryKey: ["exitAssessmentLessons", grade],
    queryFn: () => listLessons(grade, "Mathematics"),
    enabled: Boolean(studentId) && step === "select",
  });

  const questionsQuery = useQuery({
    queryKey: ["exitAssessmentQuestions", planVersionId],
    queryFn: () => getExitAssessmentQuestions(planVersionId as string),
    enabled: Boolean(planVersionId) && step === "assess",
  });

  const objectives = useMemo(
    () => questionsQuery.data?.objectives ?? [],
    [questionsQuery.data]
  );
  const hasItems = objectives.some((objective) => objective.items.length > 0);

  const formValues = useMemo<AssessmentFormValues>(
    () => ({
      answers: objectives.flatMap((objective) =>
        objective.items.map((item) => ({
          item_id: item.item_id,
          lesson_objective_id: objective.lesson_objective_id,
          selected_option: "",
        }))
      ),
      survey: objectives.map((objective) => ({
        lesson_objective_id: objective.lesson_objective_id,
        confidence: "medium" as SignalLevel,
        perceived_difficulty: "medium" as SignalLevel,
      })),
    }),
    [objectives]
  );

  const form = useForm<AssessmentFormValues>({ values: formValues });

  const itemOffsets = useMemo(() => {
    const offsets: number[] = [];
    let acc = 0;
    for (const objective of objectives) {
      offsets.push(acc);
      acc += objective.items.length;
    }
    return offsets;
  }, [objectives]);

  const watchedAnswers = useWatch({ control: form.control, name: "answers" });
  const answeredByObjective = useMemo(() => {
    const out: Record<string, { answered: number; total: number }> = {};
    for (const answer of watchedAnswers ?? []) {
      const tally = out[answer.lesson_objective_id] ?? { answered: 0, total: 0 };
      tally.total += 1;
      if (answer.selected_option) tally.answered += 1;
      out[answer.lesson_objective_id] = tally;
    }
    return out;
  }, [watchedAnswers]);

  const generateDiagnosticMutation = useMutation({
    mutationFn: () => generateDiagnostic(planVersionId as string),
    onSuccess: () => questionsQuery.refetch(),
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      const values = form.getValues();
      return submitExitAssessment({
        student_id: studentId as string,
        plan_version_id: planVersionId as string,
        answers: values.answers.filter((answer) => answer.selected_option),
        survey: values.survey,
      });
    },
    onSuccess: (data) => setDiagnosticId(data.diagnostic_id),
  });

  const generatePackMutation = useMutation({
    mutationFn: async () => {
      const plan = await createLearnerPlan(
        studentId as string,
        planVersionId as string,
        diagnosticId as string
      );
      return createBuildJob(planVersionId as string, plan.artefact_plan_id);
    },
    onSuccess: (job) => {
      setArtefactId(job.artefact_id ?? null);
      setStep("generated");
    },
  });

  return {
    step,
    objectives,
    hasItems,
    itemOffsets,
    form,
    lessonsQuery,
    questionsQuery,
    answeredByObjective,
    diagnosticId,
    artefactId,
    selectLesson: (versionId: string) => {
      setPlanVersionId(versionId);
      setStep("assess");
    },
    prepareDiagnostic: generateDiagnosticMutation.mutate,
    isPreparing: generateDiagnosticMutation.isPending,
    submit: submitMutation.mutate,
    isSubmitting: submitMutation.isPending,
    generatePack: generatePackMutation.mutate,
    isGeneratingPack: generatePackMutation.isPending,
    hasError:
      submitMutation.isError ||
      generatePackMutation.isError ||
      generateDiagnosticMutation.isError,
  };
};
