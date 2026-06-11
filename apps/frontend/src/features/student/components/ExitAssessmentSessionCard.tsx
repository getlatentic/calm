"use client";

import { Controller, type UseFormReturn } from "react-hook-form";

import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

/** 1-5 answer options per the learner-model survey spec (session level). */
const INTEREST_OPTIONS = [
  { value: 1, label: "1 · Not interested" },
  { value: 2, label: "2 · A little interested" },
  { value: 3, label: "3 · Somewhat interested" },
  { value: 4, label: "4 · Interested" },
  { value: 5, label: "5 · Very interested" },
] as const;
const AFFECT_OPTIONS = [
  { value: 1, label: "1 · Very confused" },
  { value: 2, label: "2 · Confused" },
  { value: 3, label: "3 · Okay" },
  { value: 4, label: "4 · Good" },
  { value: 5, label: "5 · Very good" },
] as const;

/**
 * Session-level survey card: Interest + Affect, asked ONCE for the whole
 * subtopic session (the per-objective confidence/difficulty questions live on
 * each objective card). Learner-model spec: Interest(s,σ), Affect(s,σ) ∈ {1..5}.
 */
export function ExitAssessmentSessionCard({
  form,
}: {
  form: UseFormReturn<AssessmentFormValues>;
}) {
  const { control } = form;
  return (
    <article className="rounded-2xl border border-(--line) bg-(--surface) p-5">
      <h3 className="mb-3 font-semibold text-(--ink)">About today&apos;s lesson</h3>
      {/* One survey question per row, matching the objective cards. */}
      <div className="flex flex-col gap-4">
        <Controller
          control={control}
          name="session.interest"
          render={({ field }) => (
            <label className="flex flex-col text-sm text-(--muted)">
              How interested were you in today&apos;s topic?
              <select
                className="mt-1 w-full max-w-[24rem] rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                onChange={(event) => field.onChange(Number(event.target.value))}
                value={field.value}
              >
                {INTEREST_OPTIONS.map((option) => (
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
          name="session.affect"
          render={({ field }) => (
            <label className="flex flex-col text-sm text-(--muted)">
              How did you feel at the end of the lesson?
              <select
                className="mt-1 w-full max-w-[24rem] rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
                onChange={(event) => field.onChange(Number(event.target.value))}
                value={field.value}
              >
                {AFFECT_OPTIONS.map((option) => (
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
