import { Controller, type ControllerRenderProps, type UseFormReturn } from "react-hook-form";

import { type Option, OptionSelect } from "@/shared/components/ui/option-select";

import type { LearnerFormState } from "../types";

type SelectField = "class_id" | "field_of_study" | "language_level" | "pace_preference" | "trade_subject";

/** Which form field a select edits, the id its label points at, and what its empty choice says. */
export type SelectSpec = { emptyLabel: string; id: string; name: SelectField };

// A Select item cannot carry an empty value, so the "nothing chosen" option uses this one.
const NONE = "none";

const toSelectValue = (value: string) => value || NONE;
const fromSelectValue = (value: string) => (value === NONE ? "" : value);

function FormSelectControl({
  field,
  spec,
  options,
  onChange,
}: {
  field: ControllerRenderProps<LearnerFormState, SelectField>;
  onChange?: (value: string) => void;
  options: readonly Option[];
  spec: SelectSpec;
}) {
  const pick = (next: string) => {
    const value = fromSelectValue(next);
    if (onChange) {
      onChange(value);
    } else {
      field.onChange(value);
    }
  };
  return (
    <OptionSelect
      id={spec.id}
      options={[{ value: NONE, label: spec.emptyLabel }, ...options]}
      value={toSelectValue(field.value)}
      onValueChange={pick}
    />
  );
}

export function FormSelect({
  form,
  spec,
  options,
  onChange,
}: {
  form: UseFormReturn<LearnerFormState>;
  onChange?: (value: string) => void;
  options: readonly Option[];
  spec: SelectSpec;
}) {
  return (
    <Controller
      control={form.control}
      name={spec.name}
      render={({ field }) => <FormSelectControl field={field} options={options} spec={spec} onChange={onChange} />}
    />
  );
}

export const asOptions = (values: string[]): Option[] => values.map((value) => ({ value, label: value }));
