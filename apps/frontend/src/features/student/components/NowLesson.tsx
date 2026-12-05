import type { ReactNode } from "react";

import { nowLessonView, type NowLessonView, weekLabel } from "@/features/student/lib/lessonRows";
import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { SyllabusLesson } from "../hooks/useStudentSyllabus";

import { lessonHref } from "./LessonSyllabusList";
import { MutedText } from "./PageParts";

function StepPills({ children }: { children: ReactNode }) {
  return <ol className="flex flex-wrap gap-2 text-xs">{children}</ol>;
}

function StepPill({ current, children }: { children: ReactNode; current: boolean }) {
  const look = current
    ? "bg-accent px-2.5 py-1 font-medium text-accent-foreground"
    : "bg-muted px-2.5 py-1 text-muted-foreground";
  return <li className={`rounded-full ${look}`}>{children}</li>;
}

function NowBody({ view }: { view: NowLessonView }) {
  switch (view.kind) {
    case "note":
      return <MutedText>Your revision note is ready. It covers what you missed in the test.</MutedText>;
    case "test":
      return (
        <StepPills>
          {view.pills.map((pill) => (
            <StepPill key={pill.label} current={pill.current}>
              {pill.label}
            </StepPill>
          ))}
        </StepPills>
      );
    default:
      return assertNever(view);
  }
}

/** The one lesson to act on now: its test to take, or its revision note to read. */
export function NowLesson({ lesson }: { lesson: SyllabusLesson }) {
  const view = nowLessonView(lesson);
  return (
    <Card data-testid="now-lesson">
      <CardHeader>
        <CardDescription className="font-medium text-primary">{weekLabel(lesson)}</CardDescription>
        <CardTitle className="text-xl">{lesson.title}</CardTitle>
      </CardHeader>
      <CardContent>
        <NowBody view={view} />
      </CardContent>
      <CardFooter>
        <Link className={buttonVariants({ size: "lg" })} href={lessonHref(lesson)}>
          {view.cta}
        </Link>
      </CardFooter>
    </Card>
  );
}
