import { describe, expect, it } from "vitest";

import type { LearnerAnswers, StudyResults, StudySource } from "../api/studyResults";

import {
  resolveAnswersView,
  resolveEvidenceRows,
  resolveImportChoice,
  resolveStandInsView,
  resolveStudyResultsView,
} from "./evidenceViews";

const answers = { source: "answers", answers: [{}] } as unknown as LearnerAnswers;
const imported = { imported: true, learners: [] } as unknown as StudyResults;
const notImported = { imported: false, learners: [] } as unknown as StudyResults;
const source = (fits: boolean) => ({ plan_version_id: "p", fits }) as unknown as StudySource;

describe("resolveAnswersView", () => {
  it("lets loading win over an error", () => {
    expect(resolveAnswersView({ isLoading: true, isError: true, data: undefined }).kind).toBe("loading");
  });

  it("lets an error win over held data", () => {
    expect(resolveAnswersView({ isLoading: false, isError: true, data: answers }).kind).toBe("failed");
  });

  it("shows nothing for no answers", () => {
    const empty = { source: "none", answers: [] } as LearnerAnswers;
    expect(resolveAnswersView({ isLoading: false, isError: false, data: empty }).kind).toBe("none");
    expect(resolveAnswersView({ isLoading: false, isError: false, data: undefined }).kind).toBe("none");
  });

  it("carries the answers", () => {
    expect(resolveAnswersView({ isLoading: false, isError: false, data: answers })).toEqual({
      kind: "answers",
      answers,
    });
  });
});

describe("resolveStudyResultsView", () => {
  it("hides while loading", () => {
    expect(resolveStudyResultsView({ isLoading: true, results: imported, planApproved: true }).kind).toBe("hidden");
  });

  it("shows imported marks even before the plan is approved", () => {
    expect(resolveStudyResultsView({ isLoading: false, results: imported, planApproved: false }).kind).toBe("imported");
  });

  it("offers the import only once the plan is approved", () => {
    expect(resolveStudyResultsView({ isLoading: false, results: notImported, planApproved: false }).kind).toBe(
      "hidden",
    );
    expect(resolveStudyResultsView({ isLoading: false, results: notImported, planApproved: true }).kind).toBe("import");
  });
});

describe("resolveImportChoice", () => {
  it("offers only the sources that fit", () => {
    const view = resolveImportChoice({ isLoading: false, sources: [source(true), source(false)] });
    expect(view.kind === "sources" && view.sources).toHaveLength(1);
  });

  it("waits while loading and explains when none fit", () => {
    expect(resolveImportChoice({ isLoading: true, sources: undefined }).kind).toBe("waiting");
    expect(resolveImportChoice({ isLoading: false, sources: [source(false)] }).kind).toBe("noneFit");
  });
});

describe("resolveStandInsView", () => {
  it("hides when there is nothing to pair, even after notes were made", () => {
    expect(resolveStandInsView({ rowCount: 0, made: [] }).kind).toBe("hidden");
  });

  it("reports the notes made", () => {
    expect(resolveStandInsView({ rowCount: 2, made: [{ student_id: "a", study_student_id: "b" }] })).toEqual({
      kind: "made",
      count: 1,
    });
  });

  it("shows the form otherwise", () => {
    expect(resolveStandInsView({ rowCount: 2, made: undefined }).kind).toBe("form");
  });
});

describe("resolveEvidenceRows", () => {
  it("lists rows even while a refresh loads", () => {
    expect(resolveEvidenceRows({ shown: [1], isLoading: true })).toEqual({ kind: "rows", learners: [1] });
  });

  it("waits while loading and says nobody once loaded", () => {
    expect(resolveEvidenceRows({ shown: [], isLoading: true }).kind).toBe("waiting");
    expect(resolveEvidenceRows({ shown: [], isLoading: false }).kind).toBe("nobody");
  });
});
