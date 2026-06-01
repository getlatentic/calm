import { useMemo, useState } from "react";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";

import {
  type SignalLevel,
  createBuildJob,
  createLearnerPlan,
  getExitAssessmentQuestions,
  listLessons,
  submitExitAssessment,
} from "@/features/student/api/exitAssessment";

/** Wizard step for the exit-assessment flow. */
export type ExitAssessmentStep = "select" | "assess" | "generated";

/** Per-item self-report (react-hook-form field). */
export type AssessmentItemField = {
  lesson_objective_id: string;
  item_id: string | null;
  is_correct: boolean;
};

/** Per-objective survey (react-hook-form field). */
export type AssessmentSurveyField = {
  lesson_objective_id: string;
  confidence: SignalLevel;
  perceived_difficulty: SignalLevel;
};

/** The full react-hook-form value shape for the assessment. */
export type AssessmentFormValues = {
  items: AssessmentItemField[];
  survey: AssessmentSurveyField[];
};

/**
 * Glue hook for the student exit-assessment flow: lesson + question queries,
 * a react-hook-form for the graded responses + survey, and the submit/generate
 * mutations. UI/wizard state (step, selected lesson) uses local state; all
 * form inputs are managed by react-hook-form.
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

  const formValues = useMemo<AssessmentFormValues>(
    () => ({
      items: objectives.flatMap((objective) =>
        objective.items.map((item) => ({
          lesson_objective_id: objective.lesson_objective_id,
          item_id: item.item_id,
          is_correct: false,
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

  const watchedItems = useWatch({ control: form.control, name: "items" });
  const perObjectiveScore = useMemo(() => {
    const out: Record<string, { score: number; max: number }> = {};
    for (const item of watchedItems ?? []) {
      const tally = out[item.lesson_objective_id] ?? { score: 0, max: 0 };
      tally.max += 1;
      if (item.is_correct) tally.score += 1;
      out[item.lesson_objective_id] = tally;
    }
    return out;
  }, [watchedItems]);

  const submitMutation = useMutation({
    mutationFn: () => {
      const values = form.getValues();
      return submitExitAssessment({
        student_id: studentId as string,
        plan_version_id: planVersionId as string,
        item_responses: values.items,
        survey: values.survey,
      });
    },
    onSuccess: (data) => setDiagnosticId(data.diagnostic_id),
  });

  const generateMutation = useMutation({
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

  const selectLesson = (versionId: string) => {
    setPlanVersionId(versionId);
    setStep("assess");
  };

  return {
    step,
    objectives,
    itemOffsets,
    form,
    lessonsQuery,
    questionsQuery,
    perObjectiveScore,
    diagnosticId,
    artefactId,
    selectLesson,
    submit: submitMutation.mutate,
    generate: generateMutation.mutate,
    isSubmitting: submitMutation.isPending,
    isGenerating: generateMutation.isPending,
    hasError: submitMutation.isError || generateMutation.isError,
  };
};
