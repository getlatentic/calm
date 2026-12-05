type CrumbWorkspace = { class_name?: string | null; subject_name?: string | null; term?: string | null };

export type CrumbsView =
  | { kind: "lesson"; classAndSubject: string; lessonTitle: string }
  | { kind: "term"; label: string };

const joined = (parts: readonly (string | null | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Where the teacher is: inside a lesson, the class and the lesson; else the class and its term. */
export function resolveCrumbs(workspace: CrumbWorkspace, lesson: { title: string } | null): CrumbsView {
  const classAndSubject = joined([workspace.class_name, workspace.subject_name]);
  if (lesson) return { kind: "lesson", classAndSubject, lessonTitle: lesson.title };
  return { kind: "term", label: joined([classAndSubject, workspace.term]) };
}
