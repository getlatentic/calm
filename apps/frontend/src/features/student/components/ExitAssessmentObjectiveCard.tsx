"use client";

import { Controller, type UseFormReturn } from "react-hook-form";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

/** 1-5 answer options per the learner-model survey spec. */
const CONFIDENCE_OPTIONS = [
  { value: 1, label: "1 · Not sure at all" },
  { value: 2, label: "2 · A little sure" },
  { value: 3, label: "3 · Somewhat sure" },
  { value: 4, label: "4 · Mostly sure" },
  { value: 5, label: "5 · Very sure" },
] as const;
const DIFFICULTY_OPTIONS = [
  { value: 1, label: "1 · Very easy" },
  { value: 2, label: "2 · Easy" },
  { value: 3, label: "3 · Okay" },
  { value: 4, label: "4 · Difficult" },
  { value: 5, label: "5 · Very difficult" },
] as const;

/**
 * One objective's SURVEY card — shown after the test questions, per objective
 * ("About Objective N: ..."), per the learner-model spec: Confidence(s,o) and
 * Difficulty(s,o) on 1-5 scales. The test questions themselves render as a flat
 * list with the objective hidden (see ExitAssessmentQuestionList).
 */
export function ExitAssessmentObjectiveCard({
  objective,
  objectiveNumber,
  surveyIndex,
  form,
}: {
  objective: ExitAssessmentObjective;
  objectiveNumber: number;
  surveyIndex: number;
  form: UseFormReturn<AssessmentFormValues>;
}) {
  const { control } = form;
  return (
    <article className="rounded-2xl border border-(--line) bg-(--surface) p-5">
      <h3 className="mb-3 font-semibold text-(--ink)">
        About Objective {objectiveNumber}:{" "}
        {objective.objective_text ?? objective.lesson_objective_id}
      </h3>
      {/* One survey question per row — side-by-side selects read as one combined
          question and cramp on small screens. */}
      <div className="flex flex-col gap-4">
        <Controller
          control={control}
          name={`survey.${surveyIndex}.confidence`}
          render={({ field }) => (
            <label className="flex flex-col text-sm text-(--muted)">
              How sure are you that you can do this by yourself?
              <select
                className="mt-1 w-full max-w-[24rem] rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                onChange={(event) => field.onChange(Number(event.target.value))}
                value={field.value}
              >
                {CONFIDENCE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        />
        <Controller
          control={control}
          name={`survey.${surveyIndex}.perceived_difficulty`}
          render={({ field }) => (
            <label className="flex flex-col text-sm text-(--muted)">
              How difficult was this for you?
              <select
                className="mt-1 w-full max-w-[24rem] rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                onChange={(event) => field.onChange(Number(event.target.value))}
                value={field.value}
              >
                {DIFFICULTY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
        />
      </div>
    </article>
  );
}
