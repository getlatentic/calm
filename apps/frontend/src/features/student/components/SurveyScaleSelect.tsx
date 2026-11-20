import { useId } from "react";
import {
  Controller,
  type FieldPath,
  type UseFormReturn,
} from "react-hook-form";

import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import type { SurveyScale } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

export type SurveyScaleOption = {
  readonly value: SurveyScale;
  readonly label: string;
};

/** A 1-5 survey question that starts unanswered, so a 3 in the data is always a choice. */
export function SurveyScaleSelect({
  form,
  name,
  question,
  options,
}: {
  form: UseFormReturn<AssessmentFormValues>;
  name: FieldPath<AssessmentFormValues>;
  question: string;
  options: readonly SurveyScaleOption[];
}) {
  const id = useId();
  const choices = options.map((option) => ({ value: String(option.value), label: option.label }));
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <div className="flex flex-col text-sm text-muted-foreground">
          <Label htmlFor={id} className="block text-sm leading-normal font-normal text-muted-foreground">
            {question}
          </Label>
          <OptionSelect
            id={id}
            options={choices}
            placeholder="Choose an answer"
            value={typeof field.value === "number" ? String(field.value) : null}
            onValueChange={(value) => field.onChange(Number(value))}
            className="mt-1 max-w-[24rem] text-foreground"
          />
        </div>
      )}
    />
  );
}
