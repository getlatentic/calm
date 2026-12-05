import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { AnswerActions, ChoiceOption } from "./AttentionParts";
import { DockCard } from "./DockCard";

/** One answer the learner can pick. */
export type Choice<T extends string> = {
  value: T;
  label: string;
  detail?: string;
}

/** What a choice card asks, and how its answer is labelled. */
export type ChoiceQuestion<T extends string> = {
  testId: string;
  title: string;
  description: string;
  choices: readonly Choice<T>[];
  submitLabel: string;
};

type ChoiceCardProps<T extends string> = {
  question: ChoiceQuestion<T>;
  onSubmit: (value: T) => void;
  /** Offered when the learner may decline to answer. */
  onSkip?: () => void;
};

/**
 * A question with one answer to pick, asked in the dock. It stays until the learner answers or,
 * where they may decline, skips it, so a prompt is never lost by a stray click.
 */
export function ChoiceCard<T extends string>({ question, onSubmit, onSkip }: ChoiceCardProps<T>) {
  const { title, description, choices, submitLabel, testId } = question;
  const { control, handleSubmit } = useForm<{ answer: T | "" }>({ defaultValues: { answer: "" } });
  const answer = useWatch({ control, name: "answer" });
  const submit = handleSubmit(({ answer: picked }) => {
    if (picked !== "") onSubmit(picked);
  });
  const canSkip = onSkip !== undefined;
  const unanswered = answer === "";
  return (
    <DockCard testId={testId} title={title} description={description}>
      <form onSubmit={submit} className="grid gap-3">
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
                  <ChoiceOption label={choice.label} detail={choice.detail} />
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        <AnswerActions>
          {canSkip && (
            <Button type="button" variant="ghost" size="sm" onClick={onSkip}>
              Skip
            </Button>
          )}
          <Button type="submit" size="sm" disabled={unanswered}>
            {submitLabel}
          </Button>
        </AnswerActions>
      </form>
    </DockCard>
  );
}
