import type { SessionState } from "@calm/attention";

import { expect, it } from "vitest";

import { askPlaceholder, canRefocus, checkinHeading } from "./readingScreen";

const state = (phase: string, overlay: unknown) => ({ phase, overlay }) as unknown as SessionState;

it("offers refocus only while active with no check-in open", () => {
  expect(canRefocus(state("active", null))).toBe(true);
  expect(canRefocus(state("active", { kind: "gaze" }))).toBe(false);
  expect(canRefocus(state("idle", null))).toBe(false);
});

it("asks about the open section when it has a title", () => {
  expect(askPlaceholder("Cells")).toBe("Ask about “Cells”");
  expect(askPlaceholder(null)).toBe("Ask about this lesson");
  expect(askPlaceholder("")).toBe("Ask about this lesson");
});

it("numbers a check-in after the finished ones and the open one", () => {
  expect(checkinHeading("Refocus", 2, true)).toBe("Refocus 3");
  expect(checkinHeading("Refocus", 2, false)).toBe("Refocus 2");
});
