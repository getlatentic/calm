import { useId } from "react";

import { cn } from "@/shared/lib/utils";

import { Label } from "./label";
import { OptionSelect, type Option } from "./option-select";

const LAYOUT = {
  stacked: "flex flex-col gap-1.5 text-sm",
  inline: "inline-flex items-center gap-3 text-sm",
} as const;

const SELECT_WIDTH = {
  stacked: "w-full",
  inline: "w-auto min-w-56",
} as const;

/** Pick one of many options from a labelled select: on one line, or stacked in a narrow column. */
export function Picker({
  label,
  options,
  value,
  onChange,
  stacked = false,
}: {
  label: string;
  options: readonly Option[];
  value: string | undefined;
  onChange: (value: string) => void;
  stacked?: boolean;
}) {
  const id = useId();
  const layout = stacked ? "stacked" : "inline";
  return (
    <div className={LAYOUT[layout]}>
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <OptionSelect
        id={id}
        options={options}
        value={value}
        onValueChange={onChange}
        className={cn(SELECT_WIDTH[layout])}
      />
    </div>
  );
}
