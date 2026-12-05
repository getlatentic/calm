import { describe, expect, it } from "vitest";

import { progressView } from "./generationProgress";

const event = (extra: { done?: number; message?: string; total?: number; }) => ({
  type: "progress" as const,
  flow: "f",
  phase: "p",
  ...extra,
});

describe("progressView", () => {
  it("shows the idle message and no bar before any event", () => {
    expect(progressView(null)).toMatchObject({ hasBar: false, countLabel: "" });
    expect(progressView(undefined).message).toContain("Working");
  });

  it("shows the bar width, count and message once a total is known", () => {
    expect(progressView(event({ done: 1, total: 4, message: "go" }))).toEqual({
      hasBar: true,
      barWidth: "25%",
      countLabel: "1 / 4 · ",
      message: "go",
    });
  });

  it("treats a missing done as zero", () => {
    expect(progressView(event({ total: 3 })).barWidth).toBe("0%");
  });
});
