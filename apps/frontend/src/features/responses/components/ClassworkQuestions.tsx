import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { type Option, OptionSelect } from "@/shared/components/ui/option-select";
import { Textarea } from "@/shared/components/ui/textarea";

import type { OnBehalfObjective } from "../api/onBehalf";
import type { WorkedQuestion } from "../lib/markedWork";

import { objectiveOptions, withoutQuestion, withQuestionChanged } from "../lib/entryFacts";
import { Hint, QuestionActions, QuestionBox, StackSection } from "./ResponseParts";

const newQuestion = (objectives: OnBehalfObjective[]): WorkedQuestion => ({
  id: crypto.randomUUID(),
  lesson_objective_id: objectives[0]?.lesson_objective_id ?? "",
  question: "",
  model_answer: "",
});

type QuestionEditorProps = {
  edits: { change: (next: Partial<WorkedQuestion>) => void; remove: () => void };
  found: WorkedQuestion;
  number: number;
  options: Option[];
};

function QuestionEditor({ found, number, options, edits }: QuestionEditorProps) {
  const onChange = edits.change;
  const objectiveId = found.lesson_objective_id || null;
  return (
    <QuestionBox bold legend={`Question ${number}`}>
      <Textarea
        aria-label={`Question ${number}`}
        placeholder="The question, as the students saw it"
        rows={2}
        value={found.question}
        onChange={(event) => onChange({ question: event.target.value })}
      />
      <Input
        aria-label={`Model answer ${number}`}
        placeholder="The model answer"
        value={found.model_answer}
        onChange={(event) => onChange({ model_answer: event.target.value })}
      />
      <QuestionActions>
        <OptionSelect
          aria-label={`Objective ${number}`}
          options={options}
          value={objectiveId}
          onValueChange={(value) => onChange({ lesson_objective_id: value })}
        />
        <Button
          className="h-auto px-0 text-destructive underline"
          size="sm"
          variant="link"
          onClick={edits.remove}
        >
          Remove
        </Button>
      </QuestionActions>
    </QuestionBox>
  );
}

/**
 * The classwork's questions, entered once for the whole class: the question, its model answer,
 * and the objective it checks. Each student's work is then marked against them.
 */
export function ClassworkQuestions({
  questions,
  objectives,
  onChange,
}: {
  objectives: OnBehalfObjective[];
  onChange: (questions: WorkedQuestion[]) => void;
  questions: WorkedQuestion[];
}) {
  const change = (id: string, next: Partial<WorkedQuestion>) => onChange(withQuestionChanged(questions, id, next));
  const options = objectiveOptions(objectives);
  const rows = questions.map((found, index) => ({
    found,
    number: index + 1,
    edits: {
      change: (next: Partial<WorkedQuestion>) => change(found.id, next),
      remove: () => onChange(withoutQuestion(questions, found.id)),
    },
  }));

  return (
    <StackSection gap={3}>
      <Hint>
        Enter the classwork&apos;s questions once. They stay for every student
        you record.
      </Hint>
      {rows.map(({ found, number, edits }) => (
        <QuestionEditor key={found.id} edits={edits} found={found} number={number} options={options} />
      ))}
      <Button
        className="h-auto px-0 font-semibold text-primary"
        variant="link"
        onClick={() => onChange([...questions, newQuestion(objectives)])}
      >
        + Add a question
      </Button>
    </StackSection>
  );
}
