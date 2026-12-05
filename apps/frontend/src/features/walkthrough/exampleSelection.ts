type LessonLike = { experiment_code: string; plan_version_id?: null | string };
type TallyLike = { judgements: number; plan_version_id?: null | string; };

export function sortLessons<T extends LessonLike>(lessons: readonly T[] | undefined): T[] {
  return [...(lessons ?? [])].sort((a, b) => a.experiment_code.localeCompare(b.experiment_code));
}

export function planVersionIds(lessons: readonly LessonLike[]): string[] {
  return lessons.flatMap((lesson) => (lesson.plan_version_id ? [lesson.plan_version_id] : []));
}

/** The lesson asked for by code, else the first one rated in Part 2, else the first. */
export function pickLesson<T extends LessonLike>(
  lessons: readonly T[],
  code: null | string,
  tallies: readonly TallyLike[],
): T | undefined {
  const inPart2 = (lesson: T) =>
    tallies.some(
      (tally) => tally.plan_version_id === lesson.plan_version_id && tally.judgements > 0,
    );
  return (
    lessons.find((each) => each.experiment_code === code) ?? lessons.find(inPart2) ?? lessons[0]
  );
}

export function pickLearner<T extends { learner_id: string }>(
  learners: readonly T[],
  learnerId: null | string,
): T | undefined {
  return learners.find((each) => each.learner_id === learnerId) ?? learners[0];
}

export function pickDraw(draws: readonly number[], draw: number): number {
  return draws.includes(draw) ? draw : (draws[0] ?? 1);
}
