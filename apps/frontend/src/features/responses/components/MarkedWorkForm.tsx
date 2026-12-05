import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import { Textarea } from "@/shared/components/ui/textarea";

import type { Mark } from "../api/onBehalf";
import { MistakeFields, Notice, QuestionBox, Stack } from "./ResponseParts";
import {
  NOT_MARKED,
  type WorkMark,
  type WorkedQuestion,
} from "../lib/markedWork";

const MARKS: { value: Mark; label: string }[] = [
  { value: "correct", label: "Correct" },
  { value: "incorrect", label: "Incorrect" },
  { value: "unmarked", label: "Not marked" },
];

function MarkChoice({
  number,
  mark,
  onMark,
}: {
  number: number;
  mark: Mark;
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
  number: number;
  given: WorkMark;
  onMark: (questionId: string, mark: WorkMark) => void;
}) {
  const set = (next: Partial<WorkMark>) => onMark(found.id, { ...given, ...next });
  const showsWorking = given.mark !== "unmarked";
  const showsMistake = given.mark === "incorrect";
  return (
    <QuestionBox legend={`${number}. ${found.question}`}>
      <MarkChoice number={number} mark={given.mark} onMark={(mark) => set({ mark })} />
      {showsWorking && (
        <Textarea
          rows={2}
          aria-label={`Working for question ${number}`}
          placeholder="The student's working (optional)"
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
  questions: WorkedQuestion[];
  marks: Record<string, WorkMark>;
  onMark: (questionId: string, mark: WorkMark) => void;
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
        <MarkedQuestion key={found.id} found={found} number={number} given={given} onMark={onMark} />
      ))}
    </Stack>
  );
}
