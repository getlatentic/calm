import { describe, expect, it } from "vitest";

import { resolvePlanReview, unmetRequirementsToShow } from "./planReviewView";

describe("resolvePlanReview", () => {
  it("is loading without a plan, even while editing", () => {
    expect(resolvePlanReview(undefined, true)).toEqual({ kind: "loading" });
  });

  it("edits or reviews the plan it was given", () => {
    expect(resolvePlanReview({ id: 1 }, true)).toEqual({ kind: "editing", plan: { id: 1 } });
    expect(resolvePlanReview({ id: 1 }, false)).toEqual({ kind: "reviewing", plan: { id: 1 } });
  });
});

describe("unmetRequirementsToShow", () => {
  it("lists the unmet requirements while the plan is open", () => {
    expect(unmetRequirementsToShow(["a"], false)).toEqual(["a"]);
    expect(unmetRequirementsToShow(undefined, false)).toEqual([]);
  });

  it("lists none once accepted", () => {
    expect(unmetRequirementsToShow(["a"], true)).toEqual([]);
  });
});
