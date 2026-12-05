import type { LearnerLesson, LearnerObjectiveResult, LearnerResults, LearnerTest } from "@/features/learners/types";

/** A lesson id as an address spells it or as the API does: the two differ only in hyphens. */
const bare = (id: string): string => id.replaceAll("-", "");

export type LessonLearnerResult = {
  lesson: LearnerLesson | null;
  objectives: LearnerObjectiveResult[];
  test: LearnerTest | null;
};

/** What one learner's results say about one lesson: its test, its objectives and its revision note. */
export function resultsForLesson(results: LearnerResults, lessonPeriodId: string): LessonLearnerResult {
  const here = (candidate: { lesson_period_id: string }) =>
    bare(candidate.lesson_period_id) === bare(lessonPeriodId);
  return {
    test: results.tests.find(here) ?? null,
    objectives: results.objectives.filter(here),
    lesson: results.lessons.find(here) ?? null,
  };
}

const NOTE_STATUS: Record<string, string> = {
  to_review: "Waiting for your review",
  approved: "Approved",
  waiting_for_test: "Opens after the class test",
  not_made: "Not made yet",
};

/** What a revision note's state says, in the teacher's words; nothing for a state not known. */
export const noteStatusText = (status: string): string => NOTE_STATUS[status] ?? "";

/** Which blocks of a learner's lesson page have something to show. */
export function lessonPageFacts(found: LessonLearnerResult | null) {
  return {
    noResult: found !== null && found.test === null,
    test: found?.test ?? null,
    objectives: found?.objectives ?? [],
    lesson: found?.lesson ?? null,
  };
}

/** The lesson under the learner's name: its title, and its week when the lesson is known. */
export function lessonSubtitle(lesson: null | undefined | { title: string; week: number }): string {
  return lesson ? `${lesson.title} · week ${lesson.week}` : "";
}
