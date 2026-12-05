import { describe, expect, it } from "vitest";

import { resolveResultsView } from "./resultsView";

describe("resolveResultsView", () => {
  it("fails on an error even when data is present", () => {
    expect(resolveResultsView({ isError: true, results: 1, instrument: 2 })).toEqual({ kind: "failed" });
  });

  it("loads until both results and instrument arrive", () => {
    expect(resolveResultsView({ isError: false, results: 1, instrument: undefined })).toEqual({ kind: "loading" });
    expect(resolveResultsView({ isError: false, results: undefined, instrument: 2 })).toEqual({ kind: "loading" });
  });

  it("is ready with both", () => {
    expect(resolveResultsView({ isError: false, results: 1, instrument: 2 })).toEqual({
      kind: "ready",
      results: 1,
      instrument: 2,
    });
  });
});
