import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { DockCard } from "./DockCard";

/** One answer the learner can pick. */
export interface Choice<T extends string> {
  value: T;
  label: string;
  detail?: string;
}

interface Props<T extends string> {
  title: string;
  description: string;
  choices: readonly Choice<T>[];
  submitLabel: string;
  testId: string;
  onSubmit: (value: T) => void;
  /** Offered when the learner may decline to answer. */
  onSkip?: () => void;
}

/**
 * A question with one answer to pick, asked in the dock. It stays until the learner answers or,
 * where they may decline, skips it, so a prompt is never lost by a stray click.
 */
export function ChoiceCard<T extends string>({ title, description, choices, submitLabel, testId, onSubmit, onSkip }: Props<T>) {
  const { control, handleSubmit } = useForm<{ answer: T | "" }>({ defaultValues: { answer: "" } });
  const answer = useWatch({ control, name: "answer" });
  return (
    <DockCard testId={testId} title={title} description={description}>
      <form onSubmit={handleSubmit(({ answer: picked }) => picked !== "" && onSubmit(picked))} className="grid gap-3">
        <Controller
          control={control}
          name="answer"
          render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={(value) => field.onChange(value as T)} className="gap-1.5">
              {choices.map((choice) => (
                <Label
                  key={choice.value}
                  className="items-center gap-3 rounded-lg border border-line px-3 py-2 transition-colors hover:bg-sunken has-data-checked:border-accent has-data-checked:bg-accent-soft"
                >
                  <RadioGroupItem value={choice.value} />
                  <span className="flex flex-col">
                    <span className="font-medium text-ink">{choice.label}</span>
                    {choice.detail !== undefined ? <span className="text-xs font-normal text-ink-2">{choice.detail}</span> : null}
                  </span>
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        <div className="flex justify-end gap-2">
          {onSkip !== undefined ? (
            <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
              Skip
            </Button>
          ) : null}
          <Button type="submit" size="sm" disabled={answer === ""}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </DockCard>
  );
}
