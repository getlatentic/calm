import type { LearnerLesson, LearnerObjectiveResult, LearnerResults, LearnerTest } from "../types";

import { recentTests, trendSentence } from "./learnerResults";

/** What a learner's page leads with: how they did, which way they are going, and what to do next. */
export type LearnerOverview = {
  counts: { gaps: number; onTrack: number; strengths: number };
  /** The objectives they have a gap in, the newest test's first. */
  gaps: LearnerObjectiveResult[];
  /** Every test, oldest first, for the scores chart. */
  history: LearnerTest[];
  latest: LearnerTest | null;
  /** The newest lesson whose revision note waits for the teacher or is approved. */
  note: LearnerLesson | null;
  /** The newest tests, oldest first. */
  recent: LearnerTest[];
  trend: null | string;
};

export function learnerOverview(results: LearnerResults): LearnerOverview {
  const newest = new Map(results.tests.map((test, index) => [test.lesson_period_id, index]));
  const recency = (objective: LearnerObjectiveResult) => newest.get(objective.lesson_period_id) ?? results.tests.length;
  const count = (band: LearnerObjectiveResult["band"]) => results.objectives.filter((o) => o.band === band).length;
  const recent = recentTests(results.tests);
  return {
    latest: results.tests[0] ?? null,
    recent,
    trend: trendSentence(recent),
    history: [...results.tests].reverse(),
    counts: { gaps: count("remediate"), onTrack: count("reinforce"), strengths: count("extend") },
    gaps: results.objectives.filter((o) => o.band === "remediate").sort((a, b) => recency(a) - recency(b)),
    note:
      results.lessons.find((lesson) => lesson.revision_note === "to_review") ??
      results.lessons.find((lesson) => lesson.revision_note === "approved") ??
      null,
  };
}
