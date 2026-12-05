import type { LearnerAnswers, StandInResult, StudyResults, StudySource } from "../api/studyResults";

/** What the learner's answers block shows, from how its request stands. */
export type AnswersView =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "none" }
  | { kind: "answers"; answers: LearnerAnswers };

export function resolveAnswersView(request: {
  isLoading: boolean;
  isError: boolean;
  data: LearnerAnswers | undefined;
}): AnswersView {
  if (request.isLoading) return { kind: "loading" };
  if (request.isError) return { kind: "failed" };
  if (!request.data || request.data.answers.length === 0) return { kind: "none" };
  return { kind: "answers", answers: request.data };
}

/** What the class-results block shows: nothing, the imported marks, or the way to import them. */
export type StudyResultsView =
  | { kind: "hidden" }
  | { kind: "imported"; results: StudyResults }
  | { kind: "import" };

export function resolveStudyResultsView(input: {
  isLoading: boolean;
  results: StudyResults | undefined;
  planApproved: boolean;
}): StudyResultsView {
  if (input.isLoading) return { kind: "hidden" };
  if (input.results?.imported) return { kind: "imported", results: input.results };
  if (!input.planApproved) return { kind: "hidden" };
  return { kind: "import" };
}

/** What the import panel offers under its intro: the sources to pick from, nothing yet, or why none fits. */
export type ImportChoiceView =
  | { kind: "sources"; sources: StudySource[] }
  | { kind: "waiting" }
  | { kind: "noneFit" };

export function resolveImportChoice(input: { isLoading: boolean; sources: StudySource[] | undefined }): ImportChoiceView {
  const fitting = (input.sources ?? []).filter((source) => source.fits);
  if (fitting.length > 0) return { kind: "sources", sources: fitting };
  if (input.isLoading) return { kind: "waiting" };
  return { kind: "noneFit" };
}

/** What the stand-in panel shows: nothing to pair, the notes being made, or the pairing form. */
export type StandInsView = { kind: "hidden" } | { kind: "made"; count: number } | { kind: "form" };

export function resolveStandInsView(input: {
  rowCount: number;
  made: StandInResult["made"] | undefined;
}): StandInsView {
  if (input.rowCount === 0) return { kind: "hidden" };
  if (input.made) return { kind: "made", count: input.made.length };
  return { kind: "form" };
}

/** What the learner rows of the lesson evidence show. */
export type EvidenceRowsView<Learner> =
  | { kind: "rows"; learners: Learner[] }
  | { kind: "waiting" }
  | { kind: "nobody" };

export function resolveEvidenceRows<Learner>(input: { shown: Learner[]; isLoading: boolean }): EvidenceRowsView<Learner> {
  if (input.shown.length > 0) return { kind: "rows", learners: input.shown };
  if (input.isLoading) return { kind: "waiting" };
  return { kind: "nobody" };
}
