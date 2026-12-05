import { Link } from "@/shared/router";

import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";

import {
  AllCaughtUp,
  EmptyNotice,
  LessonCard,
  LessonList,
  LoadError,
  Summary,
  TodoHeader,
  TodoLayout,
} from "../components/TodoParts";
import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useWorkspaceLessons } from "../hooks/useWorkspaceLessons";
import { resolveTodoView, type TodoRow } from "../lib/todoView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

function TodoLessons({ rows }: { rows: TodoRow[] }) {
  return (
    <LessonList>
      {rows.map((row) => (
        <LessonCard
          key={row.id}
          title={row.title}
          badge={row.showBadge && <Badge variant="default">Under research study</Badge>}
          when={row.when}
          action={
            <Link href={row.planPath} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              Create plan
            </Link>
          }
        />
      ))}
    </LessonList>
  );
}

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

  const view = resolveTodoView({
    workspace: currentWorkspace,
    workspaceLoading,
    isLoading,
    isError,
    todo,
    lessonCount: lessons.length,
  });

  return (
    <TodoLayout>
      <TodoHeader
        title="Lessons to create"
        subtitle={view.subtitle}
        action={
          <Link href="/app/lesson-plan" className={buttonVariants()}>
            Open lesson plan
          </Link>
        }
      />

      {view.showNoWorkspace && (
        <EmptyNotice>
          You aren&apos;t assigned to a workspace yet. Ask a researcher to
          assign your class — subjects, term and the scheme of work are
          configured under Setup.
        </EmptyNotice>
      )}
      {view.showError && <LoadError>Couldn&apos;t load lessons.</LoadError>}
      {view.showLoading && <ContentSkeleton label="Loading lessons" />}

      {view.showLessons && (
        <>
          <Summary>{view.summary}</Summary>
          {view.allCaughtUp && <AllCaughtUp />}
          {view.hasRows && <TodoLessons rows={view.rows} />}
        </>
      )}
    </TodoLayout>
  );
}
