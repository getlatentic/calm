import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

export type Option = { disabled?: boolean; label: ReactNode; value: string };

type SelectChoice = {
  disabled?: boolean;
  onValueChange: (value: string) => void;
  options: readonly Option[];
  /** Shown while nothing is chosen. */
  placeholder?: string;
  value: null | string | undefined;
};

type SelectLook = {
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
  id?: string;
  /** ``sm`` for a select inside a table row or toolbar of small controls. */
  size?: "default" | "sm";
};

type OptionSelectProps = SelectChoice & SelectLook;

/** Pick one of a list of options: the Select, given its options as data. */
export function OptionSelect({
  options,
  value,
  onValueChange,
  placeholder,
  disabled,
  id,
  className,
  size = "default",
  ...aria
}: OptionSelectProps) {
  const chosen = value ?? null;
  const pick = (next: unknown) => {
    if (typeof next === "string") {
      onValueChange(next);
    }
  };
  return (
    <Select
      disabled={disabled}
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={chosen}
      onValueChange={pick}
    >
      <SelectTrigger className={cn("w-full", className)} id={id} size={size} {...aria}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} disabled={option.disabled} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
