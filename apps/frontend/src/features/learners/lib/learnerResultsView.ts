import type { LearnerResults } from "../types";
import { learnerOverview, type LearnerOverview } from "./learnerOverview";

export type ResultsTab = "overview" | "lessons";

/** What a learner's overview or lessons tab shows, from how the results request stands. */
export type LearnerResultsView =
  | { kind: "unavailable" }
  | { kind: "loading" }
  | { kind: "lessons"; lessons: LearnerResults["lessons"] }
  | { kind: "overview"; overview: LearnerOverview };

export function resolveLearnerResultsView(input: {
  tab: ResultsTab;
  isError: boolean;
  results: LearnerResults | undefined;
}): LearnerResultsView {
  if (input.isError) return { kind: "unavailable" };
  if (!input.results) return { kind: "loading" };
  if (input.tab === "lessons") return { kind: "lessons", lessons: input.results.lessons };
  return { kind: "overview", overview: learnerOverview(input.results) };
}
