import { useTeachingWorkspace } from "../context/TeachingWorkspaceContext";
import { useLessonScope } from "../hooks/useLessonScope";
import { useWorkspaceLessons } from "../hooks/useWorkspaceLessons";

/** Where the teacher is: the class and term, and inside a lesson the class and the lesson's name. */
export function TeacherCrumbs() {
  const { currentWorkspace } = useTeachingWorkspace();
  const { lessonPeriodId } = useLessonScope();
  const { lessons } = useWorkspaceLessons(currentWorkspace?.id ?? null);
  if (!currentWorkspace) return null;

  const classAndSubject = [
    currentWorkspace.class_name,
    currentWorkspace.subject_name,
  ]
    .filter(Boolean)
    .join(" · ");
  const lesson = lessons.find(
    (candidate) => candidate.lesson_period_id === lessonPeriodId,
  );
  if (lessonPeriodId && lesson) {
    return (
      <p className="flex items-center gap-2 text-sm">
        <span className="text-(--faint)">{classAndSubject}</span>
        <span aria-hidden="true" className="text-(--faint)">
          /
        </span>
        <span className="font-semibold text-(--ink)">
          {lesson.lesson_title}
        </span>
      </p>
    );
  }
  return (
    <p className="text-sm font-semibold text-(--ink)">
      {[classAndSubject, currentWorkspace.term].filter(Boolean).join(" · ")}
    </p>
  );
}
