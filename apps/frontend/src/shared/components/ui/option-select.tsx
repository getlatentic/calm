import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

export type Option = { value: string; label: ReactNode; disabled?: boolean };

type OptionSelectProps = {
  options: readonly Option[];
  value: string | null | undefined;
  onValueChange: (value: string) => void;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  /** ``sm`` for a select inside a table row or toolbar of small controls. */
  size?: "sm" | "default";
  "aria-label"?: string;
  "aria-labelledby"?: string;
};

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
  return (
    <Select
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={value ?? null}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
      disabled={disabled}
    >
      <SelectTrigger id={id} size={size} className={cn("w-full", className)} {...aria}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
