import { describe, expect, it } from "vitest";

import { auditSaveCopy, chosenScore, isAuditComplete, toAuditSaveRequest } from "./auditRating";

const scored = {
  source_relevance: 0,
  support_sufficiency: 1,
  faithfulness: 2,
  scope_correctness: 2,
  recommendation: "",
};

describe("auditRating", () => {
  it("is complete only when every criterion has a score, zero included", () => {
    expect(isAuditComplete(scored)).toBe(true);
    expect(isAuditComplete({ ...scored, faithfulness: undefined })).toBe(false);
    expect(isAuditComplete({ ...scored, scope_correctness: 3 })).toBe(false);
  });

  it("trims the recommendation and drops it when blank", () => {
    expect(toAuditSaveRequest({ ...scored, recommendation: "  fix  " }).notes).toEqual({ recommendation: "fix" });
    expect(toAuditSaveRequest({ ...scored, recommendation: "   " }).notes).toBeNull();
  });

  it("reads a chosen score only from a number", () => {
    expect(chosenScore(0)).toBe(0);
    expect(chosenScore("1")).toBeUndefined();
  });

  it("words the save controls from completeness and prior rating", () => {
    expect(auditSaveCopy(true, true)).toEqual({
      hint: "Ready to save.",
      saveLabel: "Update audit",
      saveDisabled: false,
    });
    expect(auditSaveCopy(false, false)).toEqual({
      hint: "Score all four criteria to save.",
      saveLabel: "Save audit",
      saveDisabled: true,
    });
  });
});
