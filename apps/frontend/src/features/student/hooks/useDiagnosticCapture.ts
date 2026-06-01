/**
 * Glue hook for the student diagnostic + survey capture flow.
 *
 * Loads the lesson context (React Query), drives the per-objective + survey form
 * (react-hook-form + zod), and submits an objective-indexed exit-ticket (mutation).
 * Pure UI lives in the components; pure transforms live in services/captureModel.
 */

import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import {
  fetchCaptureLessonContext,
  submitExitTicket,
} from "@/features/student/api/captureApi";
import {
  buildExitTicketResults,
  isCaptureComplete,
} from "@/features/student/services/captureModel";
import type {
  CaptureLessonContext,
  ExitTicketSubmissionResponse,
} from "@/features/student/types/capture";

const confidenceEnum = z.enum(["low", "medium", "high"]);
const difficultyEnum = z.enum(["low", "medium", "high"]);

const captureSchema = z.object({
  objectives: z
    .array(
      z.object({
        lessonObjectiveId: z.string().min(1),
        confidence: confidenceEnum,
        perceivedDifficulty: difficultyEnum,
      })
    )
    .min(1),
  survey: z.object({
    overallConfidence: confidenceEnum,
    pacePreference: z.enum(["slow", "moderate", "fast"]),
    notes: z.string().optional(),
  }),
});

/** Form values for the capture flow (per-objective answers + lesson survey). */
export type CaptureFormValues = z.infer<typeof captureSchema>;

function defaultValues(lesson: CaptureLessonContext | undefined): CaptureFormValues {
  return {
    objectives: (lesson?.objectives ?? []).map((objective) => ({
      lessonObjectiveId: objective.lessonObjectiveId,
      confidence: "medium" as const,
      perceivedDifficulty: "medium" as const,
    })),
    survey: { overallConfidence: "medium", pacePreference: "moderate", notes: "" },
  };
}

/**
 * Diagnostic-capture controller for one lesson artefact + student.
 *
 * Returns the lesson query, the form, the submit handler, and submission state. The
 * caller renders the form; on success it can route the student to the study pack.
 */
export function useDiagnosticCapture(params: {
  artefactId: string;
  studentId: string;
  onSubmitted?: (response: ExitTicketSubmissionResponse) => void;
}) {
  const { artefactId, studentId, onSubmitted } = params;

  const lessonQuery = useQuery({
    queryKey: ["studentCaptureLesson", artefactId],
    queryFn: () => fetchCaptureLessonContext(artefactId),
    enabled: Boolean(artefactId),
  });

  const lesson = lessonQuery.data;
  const form = useForm<CaptureFormValues>({
    resolver: zodResolver(captureSchema),
    values: defaultValues(lesson),
  });

  const mutation = useMutation({
    mutationFn: (values: CaptureFormValues) => {
      if (!lesson) {
        throw new Error("Lesson context not loaded");
      }
      const results = buildExitTicketResults({
        lesson,
        objectiveResponses: values.objectives,
        survey: values.survey,
      });
      return submitExitTicket({
        student_id: studentId,
        plan_version_id: lesson.planVersionId,
        results,
      });
    },
    onSuccess: (response) => onSubmitted?.(response),
  });

  const submit = form.handleSubmit((values) => mutation.mutate(values));

  const canSubmit = useMemo(
    () => Boolean(lesson) && isCaptureComplete(lesson!, form.getValues().objectives),
    [lesson, form]
  );

  return { lessonQuery, lesson, form, submit, mutation, canSubmit };
}
