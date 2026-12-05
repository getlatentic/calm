import type { ReactNode } from "react";

import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

/** A choice of one note, from the options given as `NoteChoice`s. */
export function NoteChoices({
  legend,
  chosen,
  onChoose,
  children,
}: {
  legend: string;
  chosen: string | null;
  onChoose: (id: string) => void;
  children: ReactNode;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-sm font-semibold text-foreground">{legend}</legend>
      <RadioGroup
        value={chosen}
        onValueChange={(value) => onChoose(value as string)}
        className="gap-2"
      >
        {children}
      </RadioGroup>
    </fieldset>
  );
}

export function NoteChoice({
  id,
  title,
  hint,
}: {
  id: string;
  title: string;
  hint: string;
}) {
  return (
    <label className="flex items-center gap-3 border border-border bg-card px-3 py-2 text-sm">
      <RadioGroupItem value={id} />
      <span className="flex-1 text-foreground">{title}</span>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </label>
  );
}
