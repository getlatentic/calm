import { describe, expect, it } from "vitest";

import { endedFacts, madeStateText, workBar } from "./cardFacts";

describe("workBar", () => {
  it("is none without progress or with nothing to write", () => {
    expect(workBar(null)).toBeNull();
    expect(workBar({ done: 0, total: 0 })).toBeNull();
  });

  it("gives the share, never above one", () => {
    expect(workBar({ done: 1, total: 4 })).toEqual({ done: 1, total: 4, share: 0.25 });
    expect(workBar({ done: 9, total: 4 })?.share).toBe(1);
  });
});

describe("endedFacts", () => {
  const making = { noun: "plan", verb: "write", doing: "writing" } as const;

  it("alerts on a failure", () => {
    expect(endedFacts("failed", making)).toEqual({
      failed: true,
      role: "alert",
      tone: "alert",
      title: "Couldn't write the plan",
    });
  });

  it("only reports a stop", () => {
    expect(endedFacts("stopped", making)).toEqual({
      failed: false,
      role: "status",
      tone: "muted",
      title: "Stopped writing the plan",
    });
  });
});

describe("madeStateText", () => {
  it("says approved or what to do", () => {
    expect(madeStateText(true)).toBe("Approved");
    expect(madeStateText(false)).toBe("Draft · read it, then approve");
  });
});
