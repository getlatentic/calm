type CrumbWorkspace = { class_name?: null | string; subject_name?: null | string; term?: null | string };

export type CrumbsView =
  { classAndSubject: string; kind: "lesson"; lessonTitle: string } | { kind: "term"; label: string };

const joined = (parts: readonly (null | string | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Where the teacher is: inside a lesson, the class and the lesson; else the class and its term. */
export function resolveCrumbs(workspace: CrumbWorkspace, lesson: null | { title: string }): CrumbsView {
  const classAndSubject = joined([workspace.class_name, workspace.subject_name]);
  if (lesson) {
    return { kind: "lesson", classAndSubject, lessonTitle: lesson.title };
  }
  return { kind: "term", label: joined([classAndSubject, workspace.term]) };
}
