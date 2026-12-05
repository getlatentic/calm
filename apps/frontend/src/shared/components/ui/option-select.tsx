import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

export type Option = { value: string; label: ReactNode; disabled?: boolean };

type SelectChoice = {
  options: readonly Option[];
  value: string | null | undefined;
  onValueChange: (value: string) => void;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  disabled?: boolean;
};

type SelectLook = {
  id?: string;
  className?: string;
  /** ``sm`` for a select inside a table row or toolbar of small controls. */
  size?: "sm" | "default";
  "aria-label"?: string;
  "aria-labelledby"?: string;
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
    if (typeof next === "string") onValueChange(next);
  };
  return (
    <Select
      items={options.map((option) => ({ value: option.value, label: option.label }))}
      value={chosen}
      onValueChange={pick}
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
