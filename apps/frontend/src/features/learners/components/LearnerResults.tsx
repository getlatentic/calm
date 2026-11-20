import { Link } from "@/shared/router";

import { BAND_LABEL } from "../lib/bands";
import { buttonVariants } from "@/shared/components/ui/button";

import { lessonHref, noteHref, scoreText } from "../lib/learnerResults";
import { LearnerLesson } from "../types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";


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
