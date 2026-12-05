import { expect, it } from "vitest";

import type { StrategyInNote } from "@/features/self-study/hooks/useReadingCompanion";

import { sectionMarksView } from "./sectionMarks";

const strategy = (patch: Partial<StrategyInNote>): StrategyInNote => ({
  support: "worked_example",
  sectionId: "a",
  label: "Own label",
  finished: false,
  ...patch,
});

it("is plain without a chosen support", () => {
  expect(sectionMarksView(true, null, true)).toEqual({ kind: "plain", lastRead: true });
});

it("offers to finish a support that can be finished, only when the caller can handle it", () => {
  expect(sectionMarksView(false, strategy({}), true)).toEqual({
    kind: "chosen",
    tag: "You chose this: a worked example",
    footer: { kind: "finish", label: "I’ve worked through it" },
  });
  expect(sectionMarksView(false, strategy({}), false)).toMatchObject({ footer: { kind: "none" } });
});

it("shows done once finished, and falls back to the support's own label", () => {
  expect(sectionMarksView(false, strategy({ finished: true }), true)).toMatchObject({ footer: { kind: "done" } });
  expect(sectionMarksView(false, strategy({ support: "noticing", label: "Own label" }), true)).toMatchObject({
    tag: "You chose this: Own label",
    footer: { kind: "none" },
  });
});
