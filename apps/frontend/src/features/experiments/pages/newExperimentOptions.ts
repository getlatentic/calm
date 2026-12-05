import type { ExperimentLessonOption, ExperimentWorkspaceOption } from "../lib/experiments";

export const STEPS_WITH_STUDY = [
  "Choose study",
  "Choose school",
  "Choose workspace",
  "Choose lesson",
  "Create experiment",
];

export const STEPS_PREFILLED_STUDY = [
  "Choose school",
  "Choose workspace",
  "Choose lesson",
  "Create experiment",
];

/** Workspace label WITHOUT the school (already chosen in step 1): class · subject · term · teacher. */
export const workspaceLabel = (
  workspace: Pick<ExperimentWorkspaceOption, "class_name" | "subject_name" | "teacher_name" | "term">,
) =>
  [workspace.class_name, workspace.subject_name, workspace.term, workspace.teacher_name]
    .filter(Boolean)
    .join(" · ");

type LessonNames = Pick<ExperimentLessonOption, "lesson_subtitle" | "lesson_title">;

/**
 * A lesson is studiable only if it carries a real topic (subtopic): a teacher authors a plan for
 * that subtopic. Empty placeholder slots (title "Lesson" or blank, no subtopic) have nothing to
 * study.
 */
export const lessonTopic = (lesson: LessonNames) => {
  const subtitle = lesson.lesson_subtitle;
  const topic = (subtitle?.length ? subtitle : lesson.lesson_title).trim();
  return topic && topic.toLowerCase() !== "lesson" ? topic : null;
};

/** Lesson label: "Week N · {subtopic}". */
export const lessonLabel = (lesson: LessonNames & Pick<ExperimentLessonOption, "week_number">) =>
  `Week ${lesson.week_number} · ${lessonTopic(lesson)}`;

/** The distinct schools that have a workspace, in the order they first appear. */
export function schoolsOf(workspaces: readonly ExperimentWorkspaceOption[]) {
  const schools = new Map(
    workspaces.map((workspace) => [
      workspace.school_id,
      { id: workspace.school_id, label: workspace.school_name },
    ]),
  );
  return [...schools.values()];
}
