import { makePlanPath } from "@/features/lesson-plan/lib/planPaths";
import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";

import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useWorkspaceLessons } from "../hooks/useWorkspaceLessons";
import { Card, CardContent } from "@/shared/components/ui/card";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/**
 * Teacher "lessons to create" to-do: the subtopics in the current workspace that
 * still need a lesson plan, with an "under research study" badge so the teacher can
 * prioritise the ones a researcher has scoped into an investigation.
 */
export default function TeacherTodoPage() {
  const { currentWorkspace, isLoading: workspaceLoading } =
    useTeachingWorkspace();
  const { todo, lessons, isLoading, isError } = useWorkspaceLessons(
    currentWorkspace?.id ?? null,
  );

  return (
    <main className="mx-auto w-full max-w-4xl p-6 md:p-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Lessons to create
          </h1>
          <p className="text-sm text-muted-foreground">
            {currentWorkspace
              ? `${currentWorkspace.name} · ${currentWorkspace.subject_name}`
              : "Subtopics that still need a lesson plan."}
          </p>
        </div>
        <Link href="/app/lesson-plan">
          <Button>Open lesson plan</Button>
        </Link>
      </header>

      {!workspaceLoading && !currentWorkspace ? (
        <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
          You aren&apos;t assigned to a workspace yet. Ask a researcher to
          assign your class — subjects, term and the scheme of work are
          configured under Setup.
        </p>
      ) : null}
      {isError ? (
        <p className="mb-4 text-sm text-destructive">
          Couldn&apos;t load lessons.
        </p>
      ) : null}
      {isLoading ? (
        <ContentSkeleton label="Loading lessons" />
      ) : null}

      {!isLoading && currentWorkspace ? (
        <>
          <p className="mb-3 text-sm text-muted-foreground">
            {todo.length} of {lessons.length} lessons still need a plan.
          </p>
          {todo.length === 0 ? (
            <Card className="border-dashed [--card-spacing:--spacing(8)]"><CardContent className="text-center">
              <h3 className="font-semibold text-foreground">All caught up 🎉</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Every lesson in this class has a plan.
              </p>
            </CardContent></Card>
          ) : (
            <ul className="space-y-2">
              {todo.map((lesson) => (
                <li key={lesson.lesson_period_id}>
                  <Card className="[--card-spacing:--spacing(4)]"><CardContent className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">
                          {lesson.lesson_title}
                        </span>
                        {lesson.under_research_study ? (
                          <Badge variant="default">Under research study</Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Week {lesson.week_number} · Period{" "}
                        {lesson.period_number}
                      </p>
                    </div>
                    <Link href={makePlanPath(lesson.lesson_period_id)}>
                      <Button size="sm" variant="secondary">
                        Create plan
                      </Button>
                    </Link>
                  </CardContent></Card>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : null}
    </main>
  );
}
