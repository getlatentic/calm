import { describe, expect, it } from "vitest";

import { resolveEntryFollowUp, resolveEntryStage } from "./entryViews";

describe("resolveEntryStage", () => {
  it("loads first, then fails on an error or missing classwork, else is ready", () => {
    expect(resolveEntryStage({ loading: true, contextLoaded: false, contextFailed: true })).toBe("loading");
    expect(resolveEntryStage({ loading: false, contextLoaded: true, contextFailed: true })).toBe("failed");
    expect(resolveEntryStage({ loading: false, contextLoaded: false, contextFailed: false })).toBe("failed");
    expect(resolveEntryStage({ loading: false, contextLoaded: true, contextFailed: false })).toBe("ready");
  });
});

describe("resolveEntryFollowUp", () => {
  it("prefers the form of a picked student", () => {
    expect(resolveEntryFollowUp({ hasSelected: true, availableCount: 0, learnerCount: 3 })).toBe("form");
  });

  it("says all are recorded only when there is a roster", () => {
    expect(resolveEntryFollowUp({ hasSelected: false, availableCount: 0, learnerCount: 3 })).toBe("allRecorded");
    expect(resolveEntryFollowUp({ hasSelected: false, availableCount: 0, learnerCount: 0 })).toBe("nothing");
    expect(resolveEntryFollowUp({ hasSelected: false, availableCount: 1, learnerCount: 3 })).toBe("nothing");
  });
});
