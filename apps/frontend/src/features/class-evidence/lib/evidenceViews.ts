import type { LearnerAnswers, StandInResult, StudyResults, StudySource } from "../api/studyResults";

/** What the learner's answers block shows, from how its request stands. */
export type AnswersView =
  { answers: LearnerAnswers; kind: "answers" } | { kind: "failed" } | { kind: "loading" } | { kind: "none" };

export function resolveAnswersView(request: {
  data: LearnerAnswers | undefined;
  isError: boolean;
  isLoading: boolean;
}): AnswersView {
  if (request.isLoading) {
    return { kind: "loading" };
  }
  if (request.isError) {
    return { kind: "failed" };
  }
  if (!request.data || request.data.answers.length === 0) {
    return { kind: "none" };
  }
  return { kind: "answers", answers: request.data };
}

/** What the class-results block shows: nothing, the imported marks, or the way to import them. */
export type StudyResultsView = { kind: "hidden" } | { kind: "import" } | { kind: "imported"; results: StudyResults };

export function resolveStudyResultsView(input: {
  isLoading: boolean;
  planApproved: boolean;
  results: StudyResults | undefined;
}): StudyResultsView {
  if (input.isLoading) {
    return { kind: "hidden" };
  }
  if (input.results?.imported) {
    return { kind: "imported", results: input.results };
  }
  if (!input.planApproved) {
    return { kind: "hidden" };
  }
  return { kind: "import" };
}

/** What the import panel offers under its intro: the sources to pick from, nothing yet, or why none fits. */
export type ImportChoiceView = { kind: "noneFit" } | { kind: "sources"; sources: StudySource[] } | { kind: "waiting" };

export function resolveImportChoice(input: {
  isLoading: boolean;
  sources: StudySource[] | undefined;
}): ImportChoiceView {
  const fitting = (input.sources ?? []).filter((source) => source.fits);
  if (fitting.length > 0) {
    return { kind: "sources", sources: fitting };
  }
  if (input.isLoading) {
    return { kind: "waiting" };
  }
  return { kind: "noneFit" };
}

/** What the stand-in panel shows: nothing to pair, the notes being made, or the pairing form. */
export type StandInsView = { count: number; kind: "made" } | { kind: "form" } | { kind: "hidden" };

export function resolveStandInsView(input: {
  made: StandInResult["made"] | undefined;
  rowCount: number;
}): StandInsView {
  if (input.rowCount === 0) {
    return { kind: "hidden" };
  }
  if (input.made) {
    return { kind: "made", count: input.made.length };
  }
  return { kind: "form" };
}

/** What the learner rows of the lesson evidence show. */
export type EvidenceRowsView<Learner> =
  { kind: "nobody" } | { kind: "rows"; learners: Learner[] } | { kind: "waiting" };

export function resolveEvidenceRows<Learner>(input: {
  isLoading: boolean;
  shown: Learner[];
}): EvidenceRowsView<Learner> {
  if (input.shown.length > 0) {
    return { kind: "rows", learners: input.shown };
  }
  if (input.isLoading) {
    return { kind: "waiting" };
  }
  return { kind: "nobody" };
}
