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
import type { CaptureObjective } from "@/features/student/types/capture";

const CONFIDENCE_OPTIONS = [
  { value: "low" as const, label: "Not yet" },
  { value: "medium" as const, label: "Getting there" },
  { value: "high" as const, label: "Confident" },
];

const DIFFICULTY_OPTIONS = [
  { value: "low" as const, label: "Easy" },
  { value: "medium" as const, label: "Okay" },
  { value: "high" as const, label: "Hard" },
];

/**
 * The diagnostic section: for each lesson objective the student rates how confident
 * they feel and how hard it was. These map (in captureModel) to the objective-indexed
 * mastery signal that drives personalisation.
 */
export function DiagnosticObjectives(props: {
  objectives: CaptureObjective[];
  form: UseFormReturn<CaptureFormValues>;
}) {
  const { objectives, form } = props;
  return (
    <Card>
      <CardHeader>
        <CardTitle>How did each part go?</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {objectives.map((objective, index) => (
          <div
            key={objective.lessonObjectiveId}
            className="space-y-3 border-b border-(--line) pb-5 last:border-0 last:pb-0"
          >
            <p className="text-sm font-medium text-(--ink)">
              {index + 1}. {objective.objectiveText}
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name={`objectives.${index}.confidence`}
                render={({ field }) => (
                  <ChoicePills
                    label="How confident are you?"
                    name={`confidence-${index}`}
                    options={CONFIDENCE_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
              <Controller
                control={form.control}
                name={`objectives.${index}.perceivedDifficulty`}
                render={({ field }) => (
                  <ChoicePills
                    label="How hard was it?"
                    name={`difficulty-${index}`}
                    options={DIFFICULTY_OPTIONS}
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
