import { Controller, type ControllerRenderProps, type UseFormReturn } from "react-hook-form";

import { OptionSelect, type Option } from "@/shared/components/ui/option-select";

import type { LearnerFormState } from "../types";

type SelectField =
  | "class_id"
  | "field_of_study"
  | "trade_subject"
  | "language_level"
  | "pace_preference";

/** Which form field a select edits, the id its label points at, and what its empty choice says. */
export type SelectSpec = { name: SelectField; id: string; emptyLabel: string };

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
  spec: SelectSpec;
  options: readonly Option[];
  onChange?: (value: string) => void;
}) {
  const pick = (next: string) => {
    const value = fromSelectValue(next);
    if (onChange) onChange(value);
    else field.onChange(value);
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
  spec: SelectSpec;
  options: readonly Option[];
  onChange?: (value: string) => void;
}) {
  return (
    <Controller
      control={form.control}
      name={spec.name}
      render={({ field }) => <FormSelectControl field={field} spec={spec} options={options} onChange={onChange} />}
    />
  );
}

export const asOptions = (values: string[]): Option[] =>
  values.map((value) => ({ value, label: value }));
