import type { LessonDesign } from "./studyData";

const NONE = "—";

export type LessonRow = {
  id: string;
  topic: string | undefined;
  objectives: number;
  classNotes: number;
  part1Sets: number;
  learners: number | string;
  part2Sets: number | string;
};

/** One table row per lesson; a zero count of learners or Part 2 forms reads as a dash. */
export function lessonRows(lessons: readonly LessonDesign[], titles: ReadonlyMap<string, string>): LessonRow[] {
  return lessons.map((lesson) => ({
    id: lesson.experiment_id,
    topic: titles.get(lesson.experiment_id),
    objectives: lesson.objectives,
    classNotes: lesson.class_notes,
    part1Sets: lesson.part_1_sets,
    learners: lesson.learners || NONE,
    part2Sets: lesson.part_2_sets || NONE,
  }));
}
