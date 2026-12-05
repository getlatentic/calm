import { describe, expect, it } from "vitest";

import { resolveResultsView } from "./resultsView";

describe("resolveResultsView", () => {
  it("shows nothing before the first run, even when concluded", () => {
    expect(resolveResultsView({ hasRun: false, concluded: true, hasStudyTally: true })).toBe("nothingYet");
  });

  it("shows the study results only when concluded and tallied", () => {
    expect(resolveResultsView({ hasRun: true, concluded: true, hasStudyTally: true })).toBe("studyResults");
    expect(resolveResultsView({ hasRun: true, concluded: true, hasStudyTally: false })).toBe("report");
    expect(resolveResultsView({ hasRun: true, concluded: false, hasStudyTally: true })).toBe("report");
  });
});
