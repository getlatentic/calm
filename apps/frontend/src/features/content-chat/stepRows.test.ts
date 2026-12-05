import { describe, expect, it } from "vitest";

import type { Step } from "./steps";

import { stepRow } from "./stepRows";

describe("stepRow", () => {
  it("shows a thought as a done step that has something to open", () => {
    const thought: Step = { id: "1", from: "thinking", text: "hmm" };
    expect(stepRow(thought)).toEqual({ id: "1", state: "done", title: "Thought", said: "hmm", failed: false });
  });
  it("marks a failed call and says so in its title", () => {
    const call: Step = { id: "2", from: "tool", tool: "show_content", failed: true, observed: "bad", said: "why" };
    const row = stepRow(call);
    expect(row).toMatchObject({ id: "2", state: "failed", failed: true, said: "why", found: "bad" });
    expect(row.title.startsWith("Could not: ")).toBe(true);
  });
  it("marks a call that worked as done", () => {
    const call: Step = { id: "3", from: "tool", tool: "show_content", failed: false };
    const row = stepRow(call);
    expect(row).toMatchObject({ state: "done", failed: false });
    expect(row.title.startsWith("Could not")).toBe(false);
  });
});
