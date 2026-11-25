import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";

import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group";
import type { CheckQuestion } from "@/features/self-study/api/selfStudy";

import { SelfMarkedQuestion } from "./SelfMarkedQuestion";

/** The answer the server marks as not right without blaming any wrong option. */
const NOT_SURE = "unsure";

/**
 * The quick check, one question at a time: the lesson's own class test, or its open classwork
 * marked by the learner. "Not sure" is a real answer: marked not right, blaming no wrong option,
 * so nobody is pushed to guess. The answers go after the last one.
 */
export function QuickCheckCard({ questions, busy, onDone }: { questions: CheckQuestion[]; busy: boolean; onDone: (answers: Record<string, string>) => void }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const { control, reset } = useForm<{ choice: string }>({ defaultValues: { choice: "" } });
  const choice = useWatch({ control, name: "choice" });
  const question = questions[index];
  if (!question) return null;
  const last = index === questions.length - 1;

  const record = (answer: string) => {
    const all = { ...answers, [question.item_id]: answer };
    setAnswers(all);
    reset({ choice: "" });
    if (last) onDone(all);
    else setIndex(index + 1);
  };

  return (
    <section aria-label="Quick check" data-testid="quick-check" className="grid gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold text-ink-2">
          Question {index + 1} of {questions.length}
        </p>
        <div className="flex gap-1" aria-hidden>
          {questions.map((q, i) => (
            <span key={q.item_id} className={`h-1 w-4 rounded-full ${i <= index ? "bg-accent" : "bg-line-2"}`} />
          ))}
        </div>
      </div>
      {question.kind === "self_marked" ? (
        <SelfMarkedQuestion key={question.item_id} question={question} onMark={record} />
      ) : (
        <>
          <p className="text-[15px] font-medium text-ink">{question.stem}</p>
          <Controller
            control={control}
            name="choice"
            render={({ field }) => (
              <RadioGroup value={field.value} onValueChange={(value) => field.onChange(String(value))} className="gap-1.5">
                {[...Object.entries(question.options ?? {}), [NOT_SURE, "I'm not sure"] as const].map(([key, text]) => (
                  <Label key={key} className="items-center gap-3 rounded-lg border border-line px-3 py-2 font-normal hover:bg-sunken has-data-checked:border-accent has-data-checked:bg-accent-soft">
                    <RadioGroupItem value={key} />
                    <span className="text-sm text-ink">{text}</span>
                  </Label>
                ))}
              </RadioGroup>
            )}
          />
          <div className="flex justify-end">
            <Button size="sm" disabled={choice === "" || busy} isLoading={busy} onClick={() => record(choice)}>
              {last ? "See my note" : "Next"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
