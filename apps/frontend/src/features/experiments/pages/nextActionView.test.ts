import { describe, expect, it } from "vitest";

import type { WorkflowSnapshot } from "../lib/workflow";

import { resolveNextAction } from "./nextActionView";

const snapshot = (parts: object) => parts as WorkflowSnapshot;

describe("resolveNextAction", () => {
  it("is hidden until the snapshot arrives", () => {
    expect(resolveNextAction(undefined)).toEqual({ kind: "hidden" });
  });

  it("is all clear with no next action and nothing to attend to", () => {
    expect(resolveNextAction(snapshot({ next_action: null, attention: [] }))).toEqual({ kind: "allClear" });
    expect(resolveNextAction(snapshot({}))).toEqual({ kind: "allClear" });
  });

  it("carries the next action and the attention count", () => {
    const next = { label: "Do it" };
    expect(resolveNextAction(snapshot({ next_action: next, attention: [{}, {}] }))).toEqual({
      kind: "pending",
      next,
      attentionCount: 2,
    });
  });

  it("is pending with attention items alone", () => {
    expect(resolveNextAction(snapshot({ attention: [{}] }))).toEqual({
      kind: "pending",
      next: null,
      attentionCount: 1,
    });
  });
});
