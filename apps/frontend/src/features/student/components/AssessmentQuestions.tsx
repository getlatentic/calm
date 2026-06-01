"use client";

import { Controller, type UseFormReturn } from "react-hook-form";
import { twMerge } from "tailwind-merge";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";
import type { CaptureFormValues } from "@/features/student/hooks/useDiagnosticCapture";
import type { AssessmentItem } from "@/features/student/types/capture";

/**
 * The graded assessment: one multiple-choice question per card, the student picks
 * an option. Answers are graded server-side into per-objective mastery — this is a
 * real check, not a self-rating.
 */
export function AssessmentQuestions(props: {
  items: AssessmentItem[];
  form: UseFormReturn<CaptureFormValues>;
}) {
  const { items, form } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick check — answer each question</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {items.map((item, index) => (
          <div
            key={item.item_id}
            className="space-y-3 border-b border-(--line) pb-5 last:border-0 last:pb-0"
          >
            <p className="text-sm font-medium text-(--ink)">
              {index + 1}. {item.stem}
            </p>
            <Controller
              control={form.control}
              name={`answers.${item.item_id}`}
              render={({ field }) => (
                <div className="grid gap-2" role="radiogroup" aria-label={item.stem}>
                  {item.options.map((option) => {
                    const active = field.value === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => field.onChange(option.key)}
                        className={twMerge(
                          "flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all duration-200",
                          active
                            ? "border-(--accent) bg-(--accent-soft) text-(--ink)"
                            : "border-(--line) bg-white/50 text-(--muted) hover:text-(--ink)"
                        )}
                      >
                        <span
                          className={twMerge(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                            active
                              ? "border-(--accent) bg-(--accent) text-white"
                              : "border-(--line) text-(--muted)"
                          )}
                        >
                          {option.key}
                        </span>
                        <span>{option.text}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
