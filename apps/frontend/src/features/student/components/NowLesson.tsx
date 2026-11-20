import { buttonVariants } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

import type { SyllabusLesson } from "../hooks/useStudentSyllabus";
import { lessonHref } from "./LessonSyllabusList";

const STEPS = ["Take the test", "Get your revision note", "Practise what you missed"];

/** The one lesson to act on now: its test to take, or its revision note to read. */
export function NowLesson({ lesson }: { lesson: SyllabusLesson }) {
  const testOpen = lesson.status === "open";
  return (
    <Card data-testid="now-lesson">
      <CardHeader>
        <CardDescription className="font-medium text-primary">Week {lesson.week ?? "—"}</CardDescription>
        <CardTitle className="text-xl">{lesson.title}</CardTitle>
      </CardHeader>
      <CardContent>
        {testOpen ? (
          <ol className="flex flex-wrap gap-2 text-xs">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className={
                  index === 0
                    ? "rounded-full bg-accent px-2.5 py-1 font-medium text-accent-foreground"
                    : "rounded-full bg-muted px-2.5 py-1 text-muted-foreground"
                }
              >
                {index + 1} · {step}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">Your revision note is ready. It covers what you missed in the test.</p>
        )}
      </CardContent>
      <CardFooter>
        <Link href={lessonHref(lesson)} className={buttonVariants({ size: "lg" })}>
          {testOpen ? "Start the test" : "Read your note"}
        </Link>
      </CardFooter>
    </Card>
  );
}
