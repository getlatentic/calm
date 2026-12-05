import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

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

function TodoLessons({ rows }: { rows: TodoRow[] }) {
  return (
    <LessonList>
      {rows.map((row) => (
        <LessonCard
          key={row.id}
          action={
            <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={row.planPath}>
              Create plan
            </Link>
          }
          badge={row.showBadge && <Badge variant="default">Under research study</Badge>}
          title={row.title}
          when={row.when}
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
        action={
          <Link className={buttonVariants()} href="/app/lesson-plan">
            Open lesson plan
          </Link>
        }
        subtitle={view.subtitle}
        title="Lessons to create"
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
