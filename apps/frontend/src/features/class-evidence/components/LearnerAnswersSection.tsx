import { useLearnerAnswers } from "../hooks/useStudyResults";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const MISSED_ONLY = "Only the questions this learner got wrong were kept, so the ones they got right are not shown.";

/** Every question the learner met on the lesson, with what they answered and what was right. */
export function LearnerAnswersSection({
  lessonPeriodId,
  studentId,
}: {
  lessonPeriodId: string;
  studentId: string;
}) {
  const answers = useLearnerAnswers(lessonPeriodId, studentId);
  if (answers.isLoading) return <ContentSkeleton label="Loading their answers" />;
  if (answers.isError) return <p className="text-sm text-destructive">Couldn&apos;t load their answers.</p>;
  if (!answers.data || answers.data.answers.length === 0) return null;

  return (
    <section aria-label="Their answers" className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-foreground">Their answers</h2>
      {answers.data.source === "missed_only" ? <p className="text-xs text-muted-foreground">{MISSED_ONLY}</p> : null}
      <ol className="flex flex-col gap-3">
        {answers.data.answers.map((answer, index) => (
          <li
            key={`${index}-${answer.question}`}
            className="flex flex-col gap-2 border border-border bg-card px-4 py-3"
          >
            <p className="text-xs text-muted-foreground">{answer.objective_text}</p>
            <p className="text-sm text-foreground">{answer.question}</p>
            <p className="text-sm text-foreground">
              <span className="font-semibold">{answer.correct ? "Right: " : "Wrong: "}</span>
              {answer.student_answer || "No answer kept"}
            </p>
            {answer.correct ? null : (
              <p className="text-sm text-muted-foreground">Should be: {answer.correct_answer}</p>
            )}
            {answer.misconception ? (
              <p className="text-xs text-muted-foreground">Mistake shown: {answer.misconception}</p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
