import { describe, expect, it } from "vitest";

import type { LoadedView } from "./useMcpView";

import { mcpAppMode } from "./mcpAppMode";

describe("mcpAppMode", () => {
  it("draws the server's frame once its view is ready", () => {
    const view = { tool: "t" } as LoadedView;
    expect(mcpAppMode({ status: "ready", view })).toEqual({ kind: "frame", view });
  });
  it("waits while the view loads", () => {
    expect(mcpAppMode({ status: "loading" })).toEqual({ kind: "loading" });
  });
  it("falls back quietly when the server has no view, and with a note when it failed", () => {
    expect(mcpAppMode({ status: "none" })).toEqual({ kind: "fallback", marker: "none", explained: false });
    expect(mcpAppMode({ status: "error", message: "x" })).toEqual({
      kind: "fallback",
      marker: "failed",
      explained: true,
    });
  });
});
