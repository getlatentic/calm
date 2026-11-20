import { Link } from "@/shared/router";

import { BAND_LABEL, STANDING_LABEL } from "../lib/bands";
import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";

import {
  lessonHref,
  noteHref,
  recentTests,
  scoreText,
  trendSentence,
} from "../lib/learnerResults";
import { LearnerLesson, LearnerResults } from "../types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const HEADING = "text-sm font-medium text-foreground";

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

/** Each lesson the learner was taught: their test, their band, and where their revision note stands. */
export function LearnerLessons({ lessons }: { lessons: LearnerLesson[] }) {
  if (lessons.length === 0) return <p className="text-sm text-muted-foreground">No lesson has been taught to this learner yet.</p>;
  return (
    <section aria-label="Lessons" className="flex flex-col gap-2">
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
              <TableCell className="whitespace-normal text-foreground">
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

/** How a learner is doing: their latest scores and where they stand on every objective. */
export function LearnerProgress({ results }: { results: LearnerResults }) {
  if (results.tests.length === 0) {
    return <p className="text-sm text-muted-foreground">This learner has not sat a class test for this subject yet.</p>;
  }
  const recent = recentTests(results.tests);
  const trend = trendSentence(recent);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className={HEADING}>Recent scores</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {recent.map((test) => (
            <Card key={test.lesson_period_id} size="sm">
              <CardContent className="flex flex-col gap-1">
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
              </CardContent>
            </Card>
          ))}
        </div>
        {trend ? <p className="text-xs text-muted-foreground">{trend}</p> : null}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className={HEADING}>By objective</h2>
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
                <TableCell className="whitespace-normal font-medium text-foreground">
                  {objective.objective_text}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {STANDING_LABEL[objective.band]}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {scoreText(objective.correct, objective.out_of)}
                </TableCell>
                <TableCell className="whitespace-normal text-muted-foreground">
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
    </div>
  );
}
