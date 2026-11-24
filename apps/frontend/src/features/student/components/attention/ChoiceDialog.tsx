import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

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
 * A question with one answer to pick. It cannot be closed except by answering or, where the learner
 * may decline, by skipping, so a prompt is never dismissed by accident.
 */
export function ChoiceDialog<T extends string>({ title, description, choices, submitLabel, testId, onSubmit, onSkip }: Props<T>) {
  const { control, handleSubmit } = useForm<{ answer: T | "" }>({ defaultValues: { answer: "" } });
  const answer = useWatch({ control, name: "answer" });
  return (
    <Dialog open onOpenChange={() => {}}>
      <DialogContent data-testid={testId} showCloseButton={false} className="sm:max-w-md">
        <form onSubmit={handleSubmit(({ answer: picked }) => picked !== "" && onSubmit(picked))} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{description}</DialogDescription>
          </DialogHeader>
          <Controller
            control={control}
            name="answer"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={(value) => field.onChange(value as T)}>
                {choices.map((choice) => (
                  <Label key={choice.value} className="items-start gap-2 rounded-lg border border-line p-3 has-data-checked:border-accent">
                    <RadioGroupItem value={choice.value} />
                    <span className="flex flex-col">
                      <span className="font-medium text-ink">{choice.label}</span>
                      {choice.detail !== undefined ? <span className="text-ink-2">{choice.detail}</span> : null}
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            )}
          />
          <DialogFooter>
            {onSkip !== undefined ? (
              <Button type="button" variant="ghost" onClick={onSkip}>
                Skip
              </Button>
            ) : null}
            <Button type="submit" disabled={answer === ""}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
