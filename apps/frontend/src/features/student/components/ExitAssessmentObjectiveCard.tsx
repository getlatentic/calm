"use client";

import { Controller, type UseFormReturn } from "react-hook-form";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

type Props = {
  objective: ExitAssessmentObjective;
  itemStartIndex: number;
  surveyIndex: number;
  form: UseFormReturn<AssessmentFormValues>;
};

const SIGNALS = ["low", "medium", "high"] as const;

/** One objective's items (self-marked right/wrong) plus its confidence/difficulty survey. */
export function ExitAssessmentObjectiveCard({
  objective,
  itemStartIndex,
  surveyIndex,
  form,
}: Props) {
  const { control, register } = form;
  return (
    <article className="rounded-2xl border border-(--line) bg-(--surface) p-5">
      <h3 className="mb-3 font-semibold text-(--ink)">
        {objective.objective_text ?? objective.lesson_objective_id}
      </h3>
      <ul className="flex flex-col gap-3">
        {objective.items.map((item, index) => (
          <li key={item.item_id ?? index} className="rounded-xl bg-(--accent-soft)/40 p-3">
            <p className="text-sm text-(--ink)">{item.question ?? "(question)"}</p>
            <Controller
              control={control}
              name={`items.${itemStartIndex + index}.is_correct`}
              render={({ field }) => (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => field.onChange(true)}
                    className={`rounded-full border px-3 py-1 text-sm ${field.value ? "border-(--accent) bg-(--accent) text-white" : "border-(--line) text-(--muted)"}`}
                  >
                    I got it right
                  </button>
                  <button
                    type="button"
                    onClick={() => field.onChange(false)}
                    className={`rounded-full border px-3 py-1 text-sm ${!field.value ? "border-(--accent-deep) bg-(--accent-deep) text-white" : "border-(--line) text-(--muted)"}`}
                  >
                    I got it wrong
                  </button>
                </div>
              )}
            />
          </li>
        ))}
        {objective.items.length === 0 && (
          <li className="text-sm text-(--muted)">No practice items for this objective.</li>
        )}
      </ul>
      <div className="mt-4 flex flex-wrap gap-4">
        <label className="flex flex-col text-sm text-(--muted)">
          How confident did you feel?
          <select
            {...register(`survey.${surveyIndex}.confidence`)}
            className="mt-1 rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
          >
            {SIGNALS.map((signal) => (
              <option key={signal} value={signal}>
                {signal}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col text-sm text-(--muted)">
          How hard was it?
          <select
            {...register(`survey.${surveyIndex}.perceived_difficulty`)}
            className="mt-1 rounded-xl border border-(--line) bg-(--surface) px-3 py-2 text-(--ink)"
          >
            {SIGNALS.map((signal) => (
              <option key={signal} value={signal}>
                {signal}
              </option>
            ))}
          </select>
        </label>
      </div>
    </article>
  );
}
