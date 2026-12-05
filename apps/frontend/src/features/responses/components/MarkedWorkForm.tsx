import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Textarea } from "@/shared/components/ui/textarea";

import type { Mark } from "../api/onBehalf";

import {
  NOT_MARKED,
  type WorkedQuestion,
  type WorkMark,
} from "../lib/markedWork";
import { MistakeFields, Notice, QuestionBox, Stack } from "./ResponseParts";

const MARKS: { label: string; value: Mark; }[] = [
  { value: "correct", label: "Correct" },
  { value: "incorrect", label: "Incorrect" },
  { value: "unmarked", label: "Not marked" },
];

function MarkChoice({
  number,
  mark,
  onMark,
}: {
  mark: Mark;
  number: number;
  onMark: (mark: Mark) => void;
}) {
  return (
    <RadioGroup
      aria-label={`Mark for question ${number}`}
      className="flex gap-4"
      value={mark}
      onValueChange={(value) => onMark(value as Mark)}
    >
      {MARKS.map((option) => (
        <Label key={option.value} className="gap-1 font-normal text-muted-foreground">
          <RadioGroupItem value={option.value} />
          {option.label}
        </Label>
      ))}
    </RadioGroup>
  );
}

function MarkedQuestion({
  found,
  number,
  given,
  onMark,
}: {
  found: WorkedQuestion;
  given: WorkMark;
  number: number;
  onMark: (questionId: string, mark: WorkMark) => void;
}) {
  const set = (next: Partial<WorkMark>) => onMark(found.id, { ...given, ...next });
  const showsWorking = given.mark !== "unmarked";
  const showsMistake = given.mark === "incorrect";
  return (
    <QuestionBox legend={`${number}. ${found.question}`}>
      <MarkChoice mark={given.mark} number={number} onMark={(mark) => set({ mark })} />
      {showsWorking && (
        <Textarea
          aria-label={`Working for question ${number}`}
          placeholder="The student's working (optional)"
          rows={2}
          value={given.working}
          onChange={(event) => set({ working: event.target.value })}
        />
      )}
      {showsMistake && (
        <MistakeFields>
          <Input
            aria-label={`Mistake in question ${number}`}
            placeholder="The mistake, in a few words"
            value={given.misconception}
            onChange={(event) => set({ misconception: event.target.value })}
          />
          <Input
            aria-label={`Explanation for question ${number}`}
            placeholder="In your words (optional)"
            value={given.explanation}
            onChange={(event) => set({ explanation: event.target.value })}
          />
        </MistakeFields>
      )}
    </QuestionBox>
  );
}

/** One student's work on each question: the mark, their working, and the mistake it shows. */
export function MarkedWorkForm({
  questions,
  marks,
  onMark,
}: {
  marks: Record<string, WorkMark>;
  onMark: (questionId: string, mark: WorkMark) => void;
  questions: WorkedQuestion[];
}) {
  const ready = questions.filter((found) => found.question.trim());
  if (ready.length === 0) {
    return <Notice>Add a question above to mark this student&apos;s work.</Notice>;
  }
  const rows = ready.map((found, index) => ({
    found,
    number: index + 1,
    given: marks[found.id] ?? NOT_MARKED,
  }));
  return (
    <Stack gap={4}>
      {rows.map(({ found, number, given }) => (
        <MarkedQuestion key={found.id} found={found} given={given} number={number} onMark={onMark} />
      ))}
    </Stack>
  );
}
