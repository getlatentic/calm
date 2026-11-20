import { useLessonHome } from "@/features/lesson-home/hooks/useLessonHome";
import { BAND_LABEL, STANDING_LABEL } from "@/features/learners/lib/bands";
import { noteHref, scoreText } from "@/features/learners/lib/learnerResults";
import { useLearnerResults } from "@/features/learners/hooks/useLearnerResults";
import { buttonVariants } from "@/shared/components/ui/button";
import { RightPanel } from "@/shared/components/workspace/RightPanel";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";
import { Link } from "@/shared/router";

import { LearnerAnswersSection } from "../components/LearnerAnswersSection";
import { resultsForLesson } from "../lib/lessonLearnerResult";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

const NOTE_STATUS: Record<string, string> = {
  to_review: "Waiting for your review",
  approved: "Approved",
  waiting_for_test: "Opens after the class test",
  not_made: "Not made yet",
};

/** One learner's result on one lesson, reached from the lesson's class evidence. */
export function LessonLearnerEvidencePage({
  lessonPeriodId,
  studentId,
}: {
  lessonPeriodId: string;
  studentId: string;
}) {
  const home = useLessonHome(lessonPeriodId);
  const learner = useLearnerResults(studentId);
  const found = learner.data ? resultsForLesson(learner.data, lessonPeriodId) : null;
  const evidenceHref = `/app/lessons/${lessonPeriodId}/evidence`;

  const panel = (
    <RightPanel
      needs={[]}
      agent={<p className="text-xs text-muted-foreground/70">Each material has its own chat with the agent. Open a material to talk to it.</p>}
    />
  );

  return (
    <WorkspacePage panel={panel}>
      <div className="flex flex-col gap-5">
        <Link href={evidenceHref} className="text-sm text-muted-foreground hover:text-foreground">
          ‹ Class evidence
        </Link>
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-foreground">{learner.data?.full_name ?? "Learner"}</h1>
          <p className="text-xs text-muted-foreground">
            {home.lesson?.title ?? ""}
            {home.lesson ? ` · week ${home.lesson.week}` : ""}
          </p>
        </header>

        {learner.isLoading ? <ContentSkeleton label="Loading" /> : null}
        {learner.isError ? <p className="text-sm text-destructive">Couldn&apos;t load this learner.</p> : null}

        {found && !found.test ? (
          <p className="text-sm text-muted-foreground">This learner has no result on this lesson yet.</p>
        ) : null}

        {found?.test ? (
          <section aria-label="Result on this lesson" className="flex flex-col gap-3">
            <p className="text-sm text-foreground">
              <span className="font-semibold">Scored {scoreText(found.test.correct, found.test.out_of)}</span>
              <span className="text-muted-foreground"> · {BAND_LABEL[found.test.band]}</span>
            </p>
            {found.test.entered_by ? (
              <p className="text-xs text-muted-foreground">Entered on their behalf: {found.test.entered_by}</p>
            ) : null}
            {found.objectives.length > 0 ? (
              <ul className="border border-border bg-card">
                {found.objectives.map((objective) => (
                  <li
                    key={objective.objective_text}
                    className="flex items-center gap-4 border-t border-border px-4 py-3 first:border-t-0"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm text-foreground">{objective.objective_text}</span>
                      <span className="text-xs text-muted-foreground">
                        {scoreText(objective.correct, objective.out_of)}
                      </span>
                    </span>
                    <span className="text-sm text-muted-foreground">{STANDING_LABEL[objective.band]}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}

        {found?.test ? <LearnerAnswersSection lessonPeriodId={lessonPeriodId} studentId={studentId} /> : null}

        {found?.lesson ? (
          <section aria-label="Revision note" className="flex items-center gap-4 border border-border bg-card px-4 py-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-foreground">Their revision note</span>
              <span className="text-xs text-muted-foreground">{NOTE_STATUS[found.lesson.revision_note] ?? ""}</span>
            </span>
            {found.lesson.revision_note_id ? (
              <Link
                href={noteHref(found.lesson.revision_note_id)}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Open note
              </Link>
            ) : null}
          </section>
        ) : null}

        <Link
          href={`/app/learners/${studentId}`}
          className="self-start text-xs text-muted-foreground underline hover:text-foreground"
        >
          All of {learner.data?.full_name ?? "this learner"}&apos;s results
        </Link>
      </div>
    </WorkspacePage>
  );
}
