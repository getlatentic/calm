import { describe, expect, it } from "vitest";

import { audienceLine, currentContent, contentStatus } from "./status";
import { ContentSummary } from "./types";

const item = (overrides: Partial<ContentSummary>): ContentSummary => ({
  id: "AT-1",
  type: "revision-note",
  level: "class",
  plan_version_id: "LPV-1",
  student_id: null,
  version: 1,
  review_status: "pending",
  created_at: null,
  read_only: false,
  provenance: {},
  ...overrides,
});

describe("currentContent", () => {
  it("takes the class-level content of the type, never a learner's", () => {
    const learner = item({ id: "AT-L", level: "learner", student_id: "ST-1" });
    const classPack = item({ id: "AT-C" });
    const test = item({ id: "AT-T", type: "class-test" });

    expect(currentContent([learner, classPack, test], "revision-note")?.id).toBe("AT-C");
    expect(currentContent([learner], "revision-note")).toBeUndefined();
  });
});

describe("contentStatus", () => {
  it("is not created until it exists", () => {
    expect(contentStatus(undefined).label).toBe("Not created");
  });

  it("awaits review until approved", () => {
    expect(contentStatus(item({})).label).toBe("Awaiting your review");
  });

  it("reads an approved class test as sent to students", () => {
    expect(contentStatus(item({ review_status: "approved" })).label).toBe("Approved");
    expect(contentStatus(item({ type: "class-test", review_status: "approved" })).label).toBe(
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
