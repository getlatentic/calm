import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Textarea } from "@/shared/components/ui/textarea";

import type { OnBehalfObjective } from "../api/onBehalf";
import type { WorkedQuestion } from "../lib/markedWork";

const newQuestion = (objectives: OnBehalfObjective[]): WorkedQuestion => ({
  id: crypto.randomUUID(),
  lesson_objective_id: objectives[0]?.lesson_objective_id ?? "",
  question: "",
  model_answer: "",
});

/**
 * The classwork's questions, entered once for the whole class: the question, its model answer,
 * and the objective it checks. Each student's work is then marked against them.
 */
export function ClassworkQuestions({
  questions,
  objectives,
  onChange,
}: {
  questions: WorkedQuestion[];
  objectives: OnBehalfObjective[];
  onChange: (questions: WorkedQuestion[]) => void;
}) {
  const change = (id: string, next: Partial<WorkedQuestion>) =>
    onChange(
      questions.map((found) =>
        found.id === id ? { ...found, ...next } : found,
      ),
    );

  return (
    <section className="space-y-3">
      <p className="text-xs text-(--muted)">
        Enter the classwork&apos;s questions once. They stay for every student
        you record.
      </p>
      {questions.map((found, index) => (
        <fieldset
          key={found.id}
          className="space-y-2 border border-(--line-2) bg-(--surface) p-3"
        >
          <legend className="text-sm font-semibold text-(--ink-2)">
            Question {index + 1}
          </legend>
          <Textarea
            rows={2}
            aria-label={`Question ${index + 1}`}
            placeholder="The question, as the students saw it"
            value={found.question}
            onChange={(event) =>
              change(found.id, { question: event.target.value })
            }
          />
          <Input
            aria-label={`Model answer ${index + 1}`}
            placeholder="The model answer"
            value={found.model_answer}
            onChange={(event) =>
              change(found.id, { model_answer: event.target.value })
            }
          />
          <div className="flex items-center justify-between gap-3">
            <OptionSelect
              aria-label={`Objective ${index + 1}`}
              options={objectives.map((objective) => ({
                value: objective.lesson_objective_id,
                label: objective.objective_text || objective.lesson_objective_id,
              }))}
              value={found.lesson_objective_id || null}
              onValueChange={(value) =>
                change(found.id, { lesson_objective_id: value })
              }
            />
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0 text-(--danger-ink) underline"
              onClick={() =>
                onChange(questions.filter((other) => other.id !== found.id))
              }
            >
              Remove
            </Button>
          </div>
        </fieldset>
      ))}
      <Button
        variant="link"
        className="h-auto px-0 font-semibold text-(--accent-deep)"
        onClick={() => onChange([...questions, newQuestion(objectives)])}
      >
        + Add a question
      </Button>
    </section>
  );
}
