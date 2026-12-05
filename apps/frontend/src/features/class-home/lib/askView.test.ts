import { expect, it } from "vitest";

import { askView, type AskOutcome } from "./askView";

const view = (outcome: AskOutcome, text = "") => askView(outcome, text, "hint");

it("says why nothing opened, and points the textarea at that sentence", () => {
  expect(view({ kind: "empty" })).toMatchObject({ problem: expect.stringContaining("Say what you want"), describedBy: "hint", invalid: true });
  expect(view({ kind: "none" })).toMatchObject({ problem: expect.stringContaining("Nothing in the scheme"), describedBy: "hint", invalid: true });
});

it("says nothing is wrong before a send, and when lessons are offered", () => {
  const choose: AskOutcome = { kind: "choose", lessons: [], making: { kind: "plan" } };
  [{ kind: "idle" } as const, choose].forEach((outcome) => {
    expect(view(outcome)).toMatchObject({ problem: null, describedBy: undefined, invalid: undefined });
  });
});

it("offers the lessons only when there is a choice", () => {
  const choose: AskOutcome = { kind: "choose", lessons: [], making: { kind: "plan" } };
  expect(view(choose).choice).toBe(choose);
  expect(view({ kind: "idle" }).choice).toBeNull();
});

it("lights the send button once something is typed", () => {
  expect(view({ kind: "idle" }, "  ").sendVariant).toBe("secondary");
  expect(view({ kind: "idle" }, "slides").sendVariant).toBe("default");
});
