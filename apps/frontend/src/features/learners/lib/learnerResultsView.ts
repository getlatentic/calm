import type { LearnerResults } from "../types";

import { learnerOverview, type LearnerOverview } from "./learnerOverview";

export type ResultsTab = "lessons" | "overview";

/** What a learner's overview or lessons tab shows, from how the results request stands. */
export type LearnerResultsView =
  | { kind: "lessons"; lessons: LearnerResults["lessons"] }
  | { kind: "loading" }
  | { kind: "overview"; overview: LearnerOverview }
  | { kind: "unavailable" };

export function resolveLearnerResultsView(input: {
  isError: boolean;
  results: LearnerResults | undefined;
  tab: ResultsTab;
}): LearnerResultsView {
  if (input.isError) {
    return { kind: "unavailable" };
  }
  if (!input.results) {
    return { kind: "loading" };
  }
  if (input.tab === "lessons") {
    return { kind: "lessons", lessons: input.results.lessons };
  }
  return { kind: "overview", overview: learnerOverview(input.results) };
}
