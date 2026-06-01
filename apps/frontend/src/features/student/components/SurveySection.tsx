"use client";

import { Controller, type UseFormReturn } from "react-hook-form";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/shared/components/ui/Card";
import { ChoicePills } from "@/features/student/components/ChoicePills";
import type { CaptureFormValues } from "@/features/student/hooks/useDiagnosticCapture";

const CONFIDENCE_OPTIONS = [
  { value: "low" as const, label: "Not confident" },
  { value: "medium" as const, label: "Somewhat" },
  { value: "high" as const, label: "Very confident" },
];

const PACE_OPTIONS = [
  { value: "slow" as const, label: "Take it slow" },
  { value: "moderate" as const, label: "Normal pace" },
  { value: "fast" as const, label: "Go faster" },
];

/**
 * The post-class survey: overall confidence + preferred pace + an optional note.
 * These preferences accompany the diagnostic in the exit-ticket payload.
 */
export function SurveySection(props: { form: UseFormReturn<CaptureFormValues> }) {
  const { form } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle>A few quick questions</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <Controller
          control={form.control}
          name="survey.overallConfidence"
          render={({ field }) => (
            <ChoicePills
              label="Overall, how confident do you feel about this lesson?"
              name="overall-confidence"
              options={CONFIDENCE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <Controller
          control={form.control}
          name="survey.pacePreference"
          render={({ field }) => (
            <ChoicePills
              label="How would you like your review pack paced?"
              name="pace"
              options={PACE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
        <div className="space-y-1.5">
          <label className="text-sm font-medium text-(--ink) block" htmlFor="survey-notes">
            Anything you found tricky? (optional)
          </label>
          <textarea
            id="survey-notes"
            rows={3}
            {...form.register("survey.notes")}
            className="flex w-full rounded-xl border border-(--line) bg-white/50 px-3 py-2.5 text-sm placeholder:text-gray-400 focus:outline-hidden focus:ring-2 focus:ring-(--accent) focus:border-transparent transition-all duration-200"
            placeholder="e.g. I wasn't sure when to use the LCM..."
          />
        </div>
      </CardContent>
    </Card>
  );
}
