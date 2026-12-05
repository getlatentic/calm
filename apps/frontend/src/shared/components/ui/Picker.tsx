import { useId } from "react";

import { cn } from "@/shared/lib/utils";

import { Label } from "./label";
import { type Option, OptionSelect } from "./option-select";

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
  onChange: (value: string) => void;
  options: readonly Option[];
  stacked?: boolean;
  value: string | undefined;
}) {
  const id = useId();
  const layout = stacked ? "stacked" : "inline";
  return (
    <div className={LAYOUT[layout]}>
      <Label className="font-normal text-muted-foreground" htmlFor={id}>
        {label}
      </Label>
      <OptionSelect
        className={cn(SELECT_WIDTH[layout])}
        id={id}
        options={options}
        value={value}
        onValueChange={onChange}
      />
    </div>
  );
}
