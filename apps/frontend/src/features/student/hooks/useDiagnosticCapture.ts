/**
 * Glue hook for the student graded-assessment + survey flow.
 *
 * Loads the assessment (generating it on demand if a teacher hasn't yet), drives
 * the MCQ answers + survey form, and submits the answers for server-side grading.
 * Grading yields per-objective mastery -> objective-indexed learner state -> P1.
 */

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useMutation, useQuery } from "@tanstack/react-query";

import {
  fetchAssessment,
  generateAssessment,
  gradeAssessment,
} from "@/features/student/api/captureApi";
import { allAnswered } from "@/features/student/services/captureModel";
import type {
  AssessmentView,
  GradeAssessmentResponse,
} from "@/features/student/types/capture";

/** Form values: a chosen option key per item + the lesson survey. */
export type CaptureFormValues = {
  answers: Record<string, string>;
  survey: {
    overallConfidence: "low" | "medium" | "high";
    pacePreference: "slow" | "moderate" | "fast";
    notes?: string;
  };
};

const DEFAULT_VALUES: CaptureFormValues = {
  answers: {},
  survey: { overallConfidence: "medium", pacePreference: "moderate", notes: "" },
};

/**
 * Assessment-capture controller for one lesson + student.
 *
 * Returns the assessment query, an on-demand generate action, the form, the submit
 * handler, and submission state. On success the caller routes to the study pack.
 */
export function useDiagnosticCapture(params: {
  planVersionId: string;
  studentId: string;
  onSubmitted?: (response: GradeAssessmentResponse) => void;
}) {
  const { planVersionId, studentId, onSubmitted } = params;
  const [generating, setGenerating] = useState(false);

  const assessmentQuery = useQuery({
    queryKey: ["studentAssessment", planVersionId],
    queryFn: () => fetchAssessment(planVersionId),
    enabled: Boolean(planVersionId),
    retry: false,
  });

  const assessment: AssessmentView | undefined = assessmentQuery.data;
  const form = useForm<CaptureFormValues>({ values: DEFAULT_VALUES });

  const generate = useMutation({
    mutationFn: async () => {
      setGenerating(true);
      await generateAssessment(planVersionId);
    },
    onSettled: () => {
      setGenerating(false);
      void assessmentQuery.refetch();
    },
  });

  const grade = useMutation({
    mutationFn: (values: CaptureFormValues) => {
      const items = assessment?.items ?? [];
      return gradeAssessment({
        student_id: studentId,
        plan_version_id: planVersionId,
        answers: items.map((item) => ({
          item_id: item.item_id,
          choice: values.answers[item.item_id] ?? "",
        })),
        survey: {
          overall_confidence: values.survey.overallConfidence,
          pace_preference: values.survey.pacePreference,
          notes: values.survey.notes ?? "",
        },
      });
    },
    onSuccess: (response) => onSubmitted?.(response),
  });

  const submit = form.handleSubmit((values) => grade.mutate(values));

  const answers = useWatch({ control: form.control, name: "answers" });
  const canSubmit = Boolean(assessment) && allAnswered(assessment?.items ?? [], answers ?? {});

  // A missing assessment (404) is the "not generated yet" signal, not a hard error.
  const notGenerated =
    assessmentQuery.isError && !assessmentQuery.isLoading && !assessment;

  return {
    assessmentQuery,
    assessment,
    notGenerated,
    generate,
    generating,
    form,
    submit,
    grade,
    canSubmit,
  };
}
