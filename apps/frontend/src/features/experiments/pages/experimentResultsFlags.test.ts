import { describe, expect, it } from "vitest";

import { hasRun, isConcluded, reportFlags, studyPlanIds } from "./resultsView";

describe("results view helpers", () => {
  it("reads whether an experiment has run and whether it has ended", () => {
    expect(hasRun(undefined)).toBe(false);
    expect(isConcluded(undefined)).toBe(false);
  });

  it("lists the plan version only when there is one", () => {
    expect(studyPlanIds(undefined)).toEqual([]);
  });

  it("offers the import only while the lesson is open", () => {
    expect(reportFlags(undefined, undefined, true)).toEqual({
      hasExpert: false,
      hasCharts: false,
      canImport: false,
    });
    expect(reportFlags(undefined, undefined, false).canImport).toBe(true);
  });
});
