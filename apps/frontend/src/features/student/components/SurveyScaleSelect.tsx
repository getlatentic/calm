import { type ReactNode, useId } from "react";
import {
  Controller,
  type FieldPath,
  type UseFormReturn,
} from "react-hook-form";

import type { SurveyScale } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";

export type SurveyScaleOption = {
  readonly label: string;
  readonly value: SurveyScale;
};

function ScaleQuestion({ children }: { children: ReactNode }) {
  return <div className="flex flex-col text-sm text-muted-foreground">{children}</div>;
}

/** A 1-5 survey question that starts unanswered, so a 3 in the data is always a choice. */
export function SurveyScaleSelect({
  form,
  name,
  question,
  options,
}: {
  form: UseFormReturn<AssessmentFormValues>;
  name: FieldPath<AssessmentFormValues>;
  options: readonly SurveyScaleOption[];
  question: string;
}) {
  const id = useId();
  const selected = (value: unknown) => (typeof value === "number" ? String(value) : null);
  const look = { id, placeholder: "Choose an answer", className: "mt-1 max-w-[24rem] text-foreground" };
  const choices = options.map((option) => ({ value: String(option.value), label: option.label }));
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <ScaleQuestion>
          <Label className="block text-sm leading-normal font-normal text-muted-foreground" htmlFor={id}>
            {question}
          </Label>
          <OptionSelect
            {...look}
            options={choices}
            value={selected(field.value)}
            onValueChange={(value) => field.onChange(Number(value))}
          />
        </ScaleQuestion>
      )}
    />
  );
}
