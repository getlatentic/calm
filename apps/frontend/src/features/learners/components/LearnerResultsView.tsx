import { Link } from "@/shared/router";

import { BAND_LABEL, STANDING_LABEL } from "../lib/bands";
import { buttonVariants } from "@/shared/components/ui/button";

import {
  lessonHref,
  noteHref,
  recentTests,
  scoreText,
  trendSentence,
} from "../lib/learnerResults";
import { LearnerLesson, LearnerResults } from "../types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const OVERLINE =
  "text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70";

function LessonLink({ title, periodId }: { title: string; periodId: string }) {
  return (
    <Link
      href={lessonHref(periodId)}
      className="underline underline-offset-2 hover:text-primary"
    >
      {title}
    </Link>
  );
}

/** Where a lesson's revision note stands for the learner: a button to review it, or what it waits for. */
function RevisionNote({ lesson }: { lesson: LearnerLesson }) {
  if (lesson.revision_note === "to_review" && lesson.revision_note_id) {
    return (
      <Link
        href={noteHref(lesson.revision_note_id)}
        className={buttonVariants({ variant: "secondary", size: "sm" })}
      >
        Review
      </Link>
    );
  }
  if (lesson.revision_note === "approved") return <span>✓ Approved</span>;
  if (lesson.revision_note === "waiting_for_test")
    return <span>○ Waits for the class test</span>;
  return <span>No note yet</span>;
}

function LessonsTable({ lessons }: { lessons: LearnerLesson[] }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className={OVERLINE}>Lessons</h2>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Lesson</TableHead>
            <TableHead>Test</TableHead>
            <TableHead>Band</TableHead>
            <TableHead>Revision note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {lessons.map((lesson) => (
            <TableRow key={lesson.lesson_period_id}>
              <TableCell className="text-foreground">
                <LessonLink
                  title={lesson.lesson_title}
                  periodId={lesson.lesson_period_id}
                />
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {lesson.band ? scoreText(lesson.correct, lesson.out_of) : ""}
              </TableCell>
              <TableCell className="text-muted-foreground">
                {lesson.band ? BAND_LABEL[lesson.band] : ""}
              </TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">
                <RevisionNote lesson={lesson} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

/** How a learner is doing: the latest scores, every objective, then each lesson and its revision note. */
export function LearnerResultsView({ results }: { results: LearnerResults }) {
  if (results.tests.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <p className="text-sm text-muted-foreground">
          This learner has not sat a class test for this subject yet.
        </p>
        {results.lessons.length > 0 ? (
          <LessonsTable lessons={results.lessons} />
        ) : null}
      </div>
    );
  }
  const recent = recentTests(results.tests);
  const trend = trendSentence(recent);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className={OVERLINE}>Recent scores</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {recent.map((test) => (
            <div
              key={test.lesson_period_id}
              className="flex flex-col gap-1 border border-border bg-card p-4"
            >
              <span className="text-sm">
                <LessonLink
                  title={test.lesson_title}
                  periodId={test.lesson_period_id}
                />
              </span>
              <span className="text-base font-semibold text-foreground">
                {scoreText(test.correct, test.out_of)}
              </span>
              <span className="text-xs text-muted-foreground">
                {BAND_LABEL[test.band]}
              </span>
            </div>
          ))}
        </div>
        {trend ? <p className="text-xs text-muted-foreground">{trend}</p> : null}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className={OVERLINE}>By objective</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Objective</TableHead>
              <TableHead>Standing</TableHead>
              <TableHead>Correct</TableHead>
              <TableHead>Lesson</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {results.objectives.map((objective, index) => (
              <TableRow key={`${objective.lesson_period_id}-${index}`}>
                <TableCell className="font-medium text-foreground">
                  {objective.objective_text}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {STANDING_LABEL[objective.band]}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {scoreText(objective.correct, objective.out_of)}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <LessonLink
                    title={objective.lesson_title}
                    periodId={objective.lesson_period_id}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      {results.lessons.length > 0 ? (
        <LessonsTable lessons={results.lessons} />
      ) : null}
    </div>
  );
}
