import type { ReactElement } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import { lessonHref, lessonResultText, noteHref, revisionNoteView } from "../lib/learnerResults";
import { LearnerLesson } from "../types";
import { Notice } from "./LearnerParts";


function LessonLink({ title, periodId }: { periodId: string; title: string; }) {
  return (
    <Link
      className="underline underline-offset-2 hover:text-primary"
      href={lessonHref(periodId)}
    >
      {title}
    </Link>
  );
}

/** Where a lesson's revision note stands for the learner: a button to review it, or what it waits for. */
function RevisionNote({ lesson }: { lesson: LearnerLesson }): ReactElement {
  const view = revisionNoteView(lesson);
  switch (view.kind) {
    case "approved":
      return <span>✓ Approved</span>;
    case "none":
      return <span>No note yet</span>;
    case "to_review":
      return (
        <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={noteHref(view.noteId)}>
          Review
        </Link>
      );
    case "waiting_for_test":
      return <span>○ Waits for the class test</span>;
    default:
      return assertNever(view);
  }
}

function LessonRow({ lesson }: { lesson: LearnerLesson }) {
  const result = lessonResultText(lesson);
  return (
    <TableRow>
      <TableCell className="whitespace-normal text-foreground">
        <LessonLink periodId={lesson.lesson_period_id} title={lesson.lesson_title} />
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{result.score}</TableCell>
      <TableCell className="text-muted-foreground">{result.band}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">
        <RevisionNote lesson={lesson} />
      </TableCell>
    </TableRow>
  );
}

/** Each lesson the learner was taught: their test, their band, and where their revision note stands. */
export function LearnerLessons({ lessons }: { lessons: LearnerLesson[] }) {
  if (lessons.length === 0) return <Notice>No lesson has been taught to this learner yet.</Notice>;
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
            <LessonRow key={lesson.lesson_period_id} lesson={lesson} />
          ))}
        </TableBody>
      </Table>
    </section>
  );
}
