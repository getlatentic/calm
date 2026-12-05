import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { OptionSelect } from "@/shared/components/ui/option-select";

import { assertNever } from "@/shared/lib/assertNever";

import { resolveRaterPickerMode } from "../lib/assignmentViews";
import type { AssignedRater, RaterOption } from "../types";
import { Hint, PickerRow } from "./AssignmentParts";

export const RATER_SELECT_CLASS = "w-auto min-w-48";

const RATER_SELECT = {
  "aria-label": "Rater",
  className: RATER_SELECT_CLASS,
  placeholder: "Select a rater…",
} as const;

export const raterOptions = (raters: RaterOption[]) =>
  raters.map((rater) => ({ value: rater.rater_id, label: rater.display_name }));

/** Drop raters already on the slot, so the picker only offers fresh ones. */
export function availableRaters(all: RaterOption[], taken: AssignedRater[]): RaterOption[] {
  const takenIds = new Set(taken.map((r) => r.rater_id));
  return all.filter((rater) => !takenIds.has(rater.rater_id));
}

/** The rater dropdown shared by every place a rater is picked. */
export function RaterSelect({
  options,
  value,
  disabled,
  onChange,
}: {
  options: RaterOption[];
  value: string | null;
  disabled?: boolean;
  onChange: (raterId: string) => void;
}) {
  return (
    <OptionSelect
      {...RATER_SELECT}
      disabled={disabled}
      onValueChange={onChange}
      options={raterOptions(options)}
      value={value}
    />
  );
}

type RaterPickerProps = {
  options: RaterOption[];
  disabled: boolean;
  pending: boolean;
  onAssign: (raterId: string) => void;
};

/** A select plus an assign button. Selection stays local so submitting can clear it. */
function RaterSelectRow({ options, pending, onAssign }: Omit<RaterPickerProps, "disabled">) {
  const [selected, setSelected] = useState<string>("");
  const submit = () => {
    if (!selected) return;
    onAssign(selected);
    setSelected("");
  };
  const selectedValue = selected || null;
  const assignDisabled = !selected || pending;
  const assignLabel = pending ? "Assigning…" : "Assign";
  return (
    <PickerRow>
      <RaterSelect
        options={options}
        value={selectedValue}
        disabled={pending}
        onChange={setSelected}
      />
      <Button
        className="px-3 font-semibold"
        disabled={assignDisabled}
        onClick={submit}
      >
        {assignLabel}
      </Button>
    </PickerRow>
  );
}

/** Offers the raters not yet on a slot, or says why none can be added. */
export function RaterPicker({ options, disabled, pending, onAssign }: RaterPickerProps) {
  const mode = resolveRaterPickerMode(disabled, options.length);
  switch (mode) {
    case "atCapacity":
      return <Hint>Slot at capacity — remove a rater to add another.</Hint>;
    case "everyoneAssigned":
      return <Hint>Every rater is already assigned here.</Hint>;
    case "ready":
      return <RaterSelectRow options={options} pending={pending} onAssign={onAssign} />;
    default:
      return assertNever(mode);
  }
}
