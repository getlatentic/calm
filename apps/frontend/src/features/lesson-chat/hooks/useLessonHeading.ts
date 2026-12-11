import { useSchemeOfWork } from "@/features/curriculum/hooks/useSchemeOfWork";
import { lessonOf } from "@/features/lesson-home/lib/lessonHome";
import { useTeachingWorkspace } from "@/features/teaching-workspace/context/TeachingWorkspaceContext";

import { type LessonHeading, lessonHeading } from "../lib/lessonHeading";

/** The lesson's name and place in the term, from the class's scheme of work. */
export function useLessonHeading(lessonId: string): LessonHeading {
  const { currentWorkspace } = useTeachingWorkspace();
  const scheme = useSchemeOfWork(currentWorkspace?.term_class_subject_id);
  return lessonHeading(currentWorkspace, lessonOf(scheme.data, lessonId));
}
