import { ClassTestText } from "@calm/react";
import { type ReactNode, useId } from "react";
import { Controller, type ControllerRenderProps, type UseFormReturn } from "react-hook-form";

import type { ExitAssessmentObjective } from "@/features/student/api/exitAssessment";
import type { AssessmentFormValues } from "@/features/student/hooks/useExitAssessment";

import { numberedQuestions } from "@/features/student/lib/exitAssessmentRows";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";

import { Panel } from "./ExitAssessmentParts";

type AnswerField = ControllerRenderProps<AssessmentFormValues, `answers.${number}.selected_option`>;

function Choice({ optionKey, text, selected }: { optionKey: string; selected: boolean; text: string }) {
  const outline = selected ? "border-primary bg-accent" : "border-border";
  const radioId = useId();
  return (
    <label
      className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${outline}`}
      htmlFor={radioId}
    >
      <RadioGroupItem className="mt-0.5" id={radioId} value={optionKey} />
      <span className="flex gap-1 text-foreground">
        <span className="font-semibold">{optionKey}.</span>
        <ClassTestText text={text} />
      </span>
    </label>
  );
}

function AnswerChoices({ field, options }: { field: AnswerField; options: readonly [string, string][] }) {
  const choices = options.map(([key, text]) => ({ key, text, selected: field.value === key }));
  const chosen = field.value || null;
  return (
    <RadioGroup
      className="mt-2 flex flex-col gap-1"
      name={field.name}
      value={chosen}
      onValueChange={(value) => field.onChange(value)}
    >
      {choices.map((choice) => (
        <Choice key={choice.key} optionKey={choice.key} selected={choice.selected} text={choice.text} />
      ))}
    </RadioGroup>
  );
}

function QuestionOrder({ children }: { children: ReactNode }) {
  return <ol className="flex flex-col gap-4">{children}</ol>;
}

function QuestionItem({ children }: { children: ReactNode }) {
  return <li>{children}</li>;
}

function Stem({ number, text }: { number: number; text: string }) {
  return (
    <div className="flex gap-1 text-sm font-medium text-foreground">
      <span className="font-semibold">{number}.</span>
      <ClassTestText text={text} />
    </div>
  );
}

/**
 * The MCQ items as ONE flat, continuously numbered list — the objective each
 * question assesses stays backend metadata (learner-model UI note: visible
 * objective grouping can hint the tested skill and makes the quiz feel heavier).
 * The post-class survey, by contrast, IS shown per objective.
 */
export function ExitAssessmentQuestionList({
  objectives,
  itemOffsets,
  form,
}: {
  form: UseFormReturn<AssessmentFormValues>;
  itemOffsets: number[];
  objectives: ExitAssessmentObjective[];
}) {
  const questions = numberedQuestions(objectives, itemOffsets);
  return (
    <QuestionOrder>
      {questions.map((question) => (
        <QuestionItem key={question.itemId}>
          <Panel>
            <Stem number={question.number} text={question.stem} />
            <Controller
              control={form.control}
              name={`answers.${question.fieldIndex}.selected_option`}
              render={({ field }) => <AnswerChoices field={field} options={question.options} />}
            />
          </Panel>
        </QuestionItem>
      ))}
    </QuestionOrder>
  );
}
