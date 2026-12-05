import { describe, expect, it } from "vitest";

import { importedLearnerCount, noteCounts } from "./learnerEvidence";

describe("noteCounts", () => {
  const made = new Map([["v1", 5]]);
  const pending = [{ plan_version_id: "v1" }, { plan_version_id: "v2" }, { plan_version_id: "v1" }];

  it("counts the notes made and awaiting for the plan version", () => {
    expect(noteCounts(made, pending, "v1")).toEqual({ made: 5, awaiting: 2 });
  });

  it("is zero without an approved plan or before the notes load", () => {
    expect(noteCounts(made, pending, null)).toEqual({ made: 0, awaiting: 0 });
    expect(noteCounts(undefined, undefined, "v1")).toEqual({ made: 0, awaiting: 0 });
  });
});

describe("importedLearnerCount", () => {
  it("counts the learners once results are imported", () => {
    expect(importedLearnerCount({ imported: true, learners: [1, 2, 3] })).toBe(3);
  });

  it("is zero when nothing was imported or loaded", () => {
    expect(importedLearnerCount({ imported: false, learners: [1] })).toBe(0);
    expect(importedLearnerCount(undefined)).toBe(0);
  });
});
