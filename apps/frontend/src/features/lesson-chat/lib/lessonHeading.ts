type HeadingWorkspace = { class_name?: null | string; subject_name?: null | string };

/** What a lesson's chat is about, as its header names it. */
export type LessonHeading = { place: string; title: string };

/** The lesson's name, and its class, subject and week: "JSS1 Mathematics · Week 1". */
export function lessonHeading(
  workspace: HeadingWorkspace | null | undefined,
  lesson: null | { title: string; week: number },
): LessonHeading {
  const classAndSubject = [workspace?.class_name, workspace?.subject_name].filter(Boolean).join(" ");
  const week = lesson ? `Week ${lesson.week}` : null;
  return {
    title: lesson?.title ?? "Lesson",
    place: [classAndSubject, week].filter(Boolean).join(" · "),
  };
}
