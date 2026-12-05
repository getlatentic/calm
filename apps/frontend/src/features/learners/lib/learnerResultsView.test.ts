import { describe, expect, it } from "vitest";

import type { LearnerResults } from "../types";

import { resolveLearnerResultsView } from "./learnerResultsView";

const results = { full_name: "Ada", tests: [], objectives: [], lessons: [] } as unknown as LearnerResults;

describe("resolveLearnerResultsView", () => {
  it("is unavailable when the request failed, even if older data is held", () => {
    expect(resolveLearnerResultsView({ tab: "lessons", isError: true, results })).toEqual({ kind: "unavailable" });
  });

  it("is loading until results arrive", () => {
    expect(resolveLearnerResultsView({ tab: "overview", isError: false, results: undefined })).toEqual({
      kind: "loading",
    });
  });

  it("shows the lessons on the lessons tab", () => {
    expect(resolveLearnerResultsView({ tab: "lessons", isError: false, results })).toEqual({
      kind: "lessons",
      lessons: [],
    });
  });

  it("shows the overview on the overview tab", () => {
    const view = resolveLearnerResultsView({ tab: "overview", isError: false, results });
    expect(view.kind).toBe("overview");
  });
});
