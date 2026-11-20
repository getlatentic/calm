import { useId } from "react";

import { cn } from "@/shared/lib/utils";

import { Label } from "./label";
import { OptionSelect, type Option } from "./option-select";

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
  return (
    <div className={stacked ? "flex flex-col gap-1.5 text-sm" : "inline-flex items-center gap-3 text-sm"}>
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <OptionSelect
        id={id}
        options={options}
        value={value}
        onValueChange={onChange}
        className={cn(stacked ? "w-full" : "w-auto min-w-56")}
      />
    </div>
  );
}
