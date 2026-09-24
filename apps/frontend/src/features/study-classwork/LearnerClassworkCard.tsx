import { Badge } from "@/shared/components/ui/Badge";
import { Card } from "@/shared/components/ui/Card";
import { NoteText } from "@/features/content/components/NoteText";

import { ClassworkAnswer } from "./types";
import { useLearnerClasswork } from "./useLearnerClasswork";

const MARK_VARIANT: Record<string, "success" | "warning" | "default"> = {
  correct: "success",
  incorrect: "warning",
};

function Mark({ answer }: { answer: ClassworkAnswer | undefined }) {
  if (!answer) return <Badge variant="default">not attempted</Badge>;
  return (
    <Badge variant={MARK_VARIANT[answer.mark] ?? "default"}>
      {answer.mark}
      {answer.uncertain ? " (mark unclear)" : ""}
    </Badge>
  );
}

/**
 * A learner's classwork from the study, read only: each question, the answer the study took
 * as right, the learner's own working as the teacher marked it, and the misconception the
 * researcher read in it. It is the evidence their state on each objective was read from.
 */
export function LearnerClassworkCard({
  planVersionId,
  studentId,
}: {
  planVersionId: string | null;
  studentId: string;
}) {
  const classwork = useLearnerClasswork(planVersionId, studentId);
  if (classwork.isLoading) return <p className="text-sm text-(--muted)">Loading classwork…</p>;
  if (classwork.isError || !classwork.data) {
    return <p className="text-sm text-(--danger-ink)">Couldn&apos;t load the classwork.</p>;
  }
  const { questions, script } = classwork.data;
  if (questions.length === 0) return null;
  const answers = new Map((script?.answers ?? []).map((answer) => [answer.n, answer]));
  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-(--muted)">
          Their classwork · as the teacher marked it
        </p>
        {script ? (
          <span className="text-sm text-(--ink-2)">
            Teacher&apos;s total {script.teacher_total}
            {script.capture_complete ? "" : " · script only partly captured"}
          </span>
        ) : (
          <span className="text-sm text-(--muted)">No script for this learner</span>
        )}
      </div>
      <ol className="space-y-4">
        {questions.map((question) => {
          const answer = answers.get(question.n);
          return (
            <li key={question.n} className="space-y-2 border-t border-(--line) pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-(--muted)">
                  Question {question.n} · {question.lesson_objective_id}
                </p>
                {script ? <Mark answer={answer} /> : null}
              </div>
              <NoteText text={question.text} />
              {question.answer ? (
                <div className="text-xs text-(--muted)">
                  Expected answer:
                  <NoteText text={question.answer} />
                </div>
              ) : null}
              {answer?.working ? (
                <div className="rounded-md bg-(--sunken) p-3">
                  <NoteText text={answer.working} />
                </div>
              ) : null}
              {answer?.misconception_code ? (
                <p className="text-sm text-(--ink-2)">
                  <span className="font-mono text-xs">{answer.misconception_code}</span>
                  {answer.misconception_why ? ` — ${answer.misconception_why}` : ""}
                </p>
              ) : null}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
