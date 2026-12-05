import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { AnswerActions, ChoiceOption } from "./AttentionParts";
import { DockCard } from "./DockCard";

/** One answer the learner can pick. */
type Choice<T extends string> = {
  detail?: string;
  label: string;
  value: T;
};

/** What a choice card asks, and how its answer is labelled. */
type ChoiceQuestion<T extends string> = {
  choices: readonly Choice<T>[];
  description: string;
  submitLabel: string;
  testId: string;
  title: string;
};

type ChoiceCardProps<T extends string> = {
  /** Offered when the learner may decline to answer. */
  onSkip?: () => void;
  onSubmit: (value: T) => void;
  question: ChoiceQuestion<T>;
};

/**
 * A question with one answer to pick, asked in the dock. It stays until the learner answers or,
 * where they may decline, skips it, so a prompt is never lost by a stray click.
 */
export function ChoiceCard<T extends string>({ question, onSubmit, onSkip }: ChoiceCardProps<T>) {
  const { title, description, choices, submitLabel, testId } = question;
  const { control, handleSubmit } = useForm<{ answer: "" | T }>({ defaultValues: { answer: "" } });
  const answer = useWatch({ control, name: "answer" });
  const submit = handleSubmit(({ answer: picked }) => {
    if (picked !== "") {
      onSubmit(picked);
    }
  });
  const canSkip = onSkip !== undefined;
  const unanswered = answer === "";
  return (
    <DockCard description={description} testId={testId} title={title}>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <Controller
          control={control}
          name="answer"
          render={({ field }) => (
            <RadioGroup className="gap-1.5" value={field.value} onValueChange={(value) => field.onChange(value as T)}>
              {choices.map((choice) => (
                <Label
                  key={choice.value}
                  className="border-line hover:bg-sunken has-data-checked:bg-accent-soft items-center gap-3 rounded-lg border px-3 py-2 transition-colors has-data-checked:border-accent"
                >
                  <RadioGroupItem value={choice.value} />
                  <ChoiceOption detail={choice.detail} label={choice.label} />
                </Label>
              ))}
            </RadioGroup>
          )}
        />
        <AnswerActions>
          {canSkip && (
            <Button size="sm" type="button" variant="ghost" onClick={onSkip}>
              Skip
            </Button>
          )}
          <Button disabled={unanswered} size="sm" type="submit">
            {submitLabel}
          </Button>
        </AnswerActions>
      </form>
    </DockCard>
  );
}
