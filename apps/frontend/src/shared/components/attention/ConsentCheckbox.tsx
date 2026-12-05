import { type Control, Controller } from "react-hook-form";

import { Checkbox } from "@/shared/components/ui/checkbox";
import { Label } from "@/shared/components/ui/label";
import { cn } from "@/shared/lib/utils";

import { ConsentField, ConsentHint } from "./AttentionParts";

/** A checkbox reports `true`, `false` or "indeterminate"; only `true` is a tick. */
const isTicked = (value: unknown) => value === true;

/** The adult's agreement to use the camera. `missing` marks it when the learner pressed on without ticking. */
export function ConsentCheckbox({ control, missing }: { control: Control<{ adult: boolean }>; missing: boolean }) {
  const border = missing ? "border-warning bg-warning-tint" : "border-line";
  const describedBy = missing ? "adult-hint" : undefined;
  return (
    <Controller
      control={control}
      name="adult"
      render={({ field }) => (
        <ConsentField>
          <Label
            className={cn(
              "items-start gap-2 rounded-lg border p-3 text-sm font-normal text-ink-2 has-data-checked:border-accent has-data-checked:bg-accent-soft",
              border,
            )}
          >
            <Checkbox
              ref={field.ref}
              aria-describedby={describedBy}
              checked={field.value}
              onCheckedChange={(value) => field.onChange(isTicked(value))}
            />
            <span>I am 18 or older and I agree to use my camera for this.</span>
          </Label>
          {missing && <ConsentHint>↑ Tick this first</ConsentHint>}
        </ConsentField>
      )}
    />
  );
}
