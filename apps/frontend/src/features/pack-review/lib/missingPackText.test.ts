import { describe, expect, it } from "vitest";

import { awaitingPackTitle, failedBadgeText } from "./missingPackText";

describe("awaitingPackTitle", () => {
  it("is singular for one student only", () => {
    expect(awaitingPackTitle(1)).toBe("1 student awaiting a pack");
    expect(awaitingPackTitle(2)).toBe("2 students awaiting a pack");
  });
});

describe("failedBadgeText", () => {
  it("adds the category when there is one", () => {
    expect(failedBadgeText("timeout")).toBe("Failed (timeout)");
    expect(failedBadgeText(null)).toBe("Failed");
    expect(failedBadgeText("")).toBe("Failed");
  });
});
