import { describe, expect, it } from "vitest";

import { audienceLine, currentMaterial, materialStatus } from "./status";
import { MaterialSummary } from "./types";

const material = (overrides: Partial<MaterialSummary>): MaterialSummary => ({
  id: "AT-1",
  type: "revision-pack",
  level: "class",
  plan_version_id: "LPV-1",
  student_id: null,
  version: 1,
  review_status: "pending",
  created_at: null,
  provenance: {},
  ...overrides,
});

describe("currentMaterial", () => {
  it("takes the class-level material of the type, never a learner's", () => {
    const learner = material({ id: "AT-L", level: "learner", student_id: "ST-1" });
    const classPack = material({ id: "AT-C" });
    const test = material({ id: "AT-T", type: "class-test" });

    expect(currentMaterial([learner, classPack, test], "revision-pack")?.id).toBe("AT-C");
    expect(currentMaterial([learner], "revision-pack")).toBeUndefined();
  });
});

describe("materialStatus", () => {
  it("is not created until a material exists", () => {
    expect(materialStatus(undefined).label).toBe("Not created");
  });

  it("awaits review until approved", () => {
    expect(materialStatus(material({})).label).toBe("Awaiting your review");
  });

  it("reads an approved class test as sent to students", () => {
    expect(materialStatus(material({ review_status: "approved" })).label).toBe("Approved");
    expect(materialStatus(material({ type: "class-test", review_status: "approved" })).label).toBe(
      "Sent to students"
    );
  });
});

describe("audienceLine", () => {
  it("names the reader in words, never the placeholder", () => {
    expect(audienceLine("{reader} who sat in this lesson")).toBe("a learner who sat in this lesson");
    expect(audienceLine("the teacher who will teach this lesson")).toBe(
      "the teacher who will teach this lesson"
    );
  });
});
