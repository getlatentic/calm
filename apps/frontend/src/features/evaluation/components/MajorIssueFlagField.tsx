import { UseFormRegisterReturn } from "react-hook-form";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";

import { EvaluationMajorIssueFlag } from "../types";

type MajorIssueFlagFieldProps = {
  flags: EvaluationMajorIssueFlag[];
  onToggle: (key: string) => void;
  otherProps: UseFormRegisterReturn;
  selected: string[];
  showOther: boolean;
};

type FlagOptionProps = {
  flag: EvaluationMajorIssueFlag;
  onToggle: (key: string) => void;
  selected: string[];
};

function FlagOption({ flag, selected, onToggle }: FlagOptionProps) {
  const isChecked = selected.includes(flag.key);
  return (
    <label className="flex items-start gap-2 text-sm text-foreground">
      <Checkbox checked={isChecked} className="mt-0.5" onCheckedChange={() => onToggle(flag.key)} />
      <span>
        <span className="font-medium">{flag.label}</span>
        {flag.description && (
          <span className="block text-xs leading-5 text-muted-foreground">{flag.description}</span>
        )}
      </span>
    </label>
  );
}

/**
 * Renders the Protocol §3.4 H1 major-issue checklist — a categorical
 * failure-mode tag the rater ticks alongside the 1-5 dimension scores. When the
 * "Other" flag is selected a free-text detail field is revealed.
 */
export function MajorIssueFlagField({
  flags,
  selected,
  onToggle,
  showOther,
  otherProps,
}: MajorIssueFlagFieldProps) {
  return (
    <fieldset className="space-y-3">
      <div className="space-y-1">
        <legend className="text-sm font-medium text-foreground">
          Flag any problems (optional)
        </legend>
        <p className="text-sm leading-6 text-muted-foreground">
          Tick all that apply. These are separate from the scores above — leave blank if none
          apply.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {flags.map((flag) => (
          <FlagOption key={flag.key} flag={flag} selected={selected} onToggle={onToggle} />
        ))}
      </div>
      {showOther && <Input placeholder="Describe the other issue" type="text" {...otherProps} />}
    </fieldset>
  );
}
