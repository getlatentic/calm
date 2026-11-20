import { describe, expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { askHref, resolveAsk } from "./askIntent";

const week = (number: number, title: string, lessons: string[], current = false): WeekRow => ({
  id: `w${number}`,
  number,
  title,
  startsOn: null,
  current,
  waiting: 0,
  lessons: lessons.map((lesson, index) => ({ id: `w${number}-${index}`, title: lesson, waiting: null })),
});

const WEEKS = [
  week(3, "LCM / HCF", ["LCM of whole numbers", "HCF of whole numbers"]),
  week(4, "Fractions - 1", ["Equivalent fractions"]),
  week(10, "Estimation", ["Rounding to the nearest ten and hundred", "Estimating sums"], true),
  week(11, "Revision", ["Revision of fractions"]),
];
const MATERIALS = [
  { type: "class-test", label: "Class test" },
  { type: "slide-deck", label: "Slide deck" },
];

describe("resolveAsk", () => {
  it("finds a lesson by its topic and asks for its plan by default", () => {
    expect(resolveAsk("a lesson on LCM", WEEKS, 10, MATERIALS)).toEqual({
      kind: "lesson",
      lesson: { id: "w3-0", title: "LCM of whole numbers", weekNumber: 3 },
      making: { kind: "plan" },
    });
  });

  it("names a material from the class's plugins", () => {
    const result = resolveAsk("make a quiz on rounding", WEEKS, 10, MATERIALS);
    expect(result).toMatchObject({
      kind: "lesson",
      lesson: { title: "Rounding to the nearest ten and hundred" },
      making: { kind: "material", type: "class-test", label: "Class test" },
    });
  });

  it("reads this week, next week and a week number", () => {
    expect(resolveAsk("slides for this week", WEEKS, 10, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ weekNumber: 10 }, { weekNumber: 10 }],
      making: { kind: "material", type: "slide-deck" },
    });
    expect(resolveAsk("plan next week", WEEKS, 10, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w11-0" },
    });
    expect(resolveAsk("week 4", WEEKS, 10, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w4-0" },
    });
  });

  it("lets the teacher choose between lessons that match as well", () => {
    expect(resolveAsk("whole numbers", WEEKS, 10, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ id: "w3-0" }, { id: "w3-1" }],
    });
  });

  it("says when nothing in the scheme matches, or nothing was asked", () => {
    expect(resolveAsk("photosynthesis", WEEKS, 10, MATERIALS)).toEqual({ kind: "none" });
    expect(resolveAsk("make a lesson", WEEKS, 10, MATERIALS)).toEqual({ kind: "none" });
  });

  it("does not offer a material the class cannot make", () => {
    expect(resolveAsk("lesson note on rounding", WEEKS, 10, MATERIALS)).toMatchObject({
      making: { kind: "plan" },
    });
  });
});

describe("askHref", () => {
  const lesson = { id: "w3-0", title: "LCM of whole numbers", weekNumber: 3 };
  it("starts the agent on a plan not made yet, and opens the lesson otherwise", () => {
    expect(askHref(lesson, { kind: "plan" }, new Set())).toBe("/app/lessons/w3-0/plan/new?start=agent");
    expect(askHref(lesson, { kind: "plan" }, new Set(["w3-0"]))).toBe("/app/lessons/w3-0");
    expect(askHref(lesson, { kind: "material", type: "class-test", label: "Class test" }, new Set())).toBe(
      "/app/lessons/w3-0",
    );
  });
});
