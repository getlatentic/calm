import { describe, expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";

import { askedFor, askHref, resolveAsk } from "./askIntent";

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
    expect(resolveAsk("a lesson on LCM", WEEKS, { week: 10 }, MATERIALS)).toEqual({
      kind: "lesson",
      lesson: { id: "w3-0", title: "LCM of whole numbers", weekNumber: 3 },
      making: { kind: "plan" },
    });
  });

  it("names a material from the class's plugins", () => {
    const result = resolveAsk("make a quiz on rounding", WEEKS, { week: 10 }, MATERIALS);
    expect(result).toMatchObject({
      kind: "lesson",
      lesson: { title: "Rounding to the nearest ten and hundred" },
      making: { kind: "material", type: "class-test", label: "Class test" },
    });
  });

  it("reads this week, next week and a week number", () => {
    expect(resolveAsk("slides for this week", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ weekNumber: 10 }, { weekNumber: 10 }],
      making: { kind: "material", type: "slide-deck" },
    });
    expect(resolveAsk("plan next week", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w11-0" },
    });
    expect(resolveAsk("week 4", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w4-0" },
    });
  });

  it("lets the teacher choose between lessons that match as well", () => {
    expect(resolveAsk("whole numbers", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ id: "w3-0" }, { id: "w3-1" }],
    });
  });

  it("says when nothing in the scheme matches, or nothing was asked and no week is shown", () => {
    expect(resolveAsk("photosynthesis", WEEKS, { week: 10 }, MATERIALS)).toEqual({ kind: "none" });
    expect(resolveAsk("make a lesson", WEEKS, { week: null }, MATERIALS)).toEqual({ kind: "none" });
  });

  it("reads an ask that names no week or topic as about the week the box shows", () => {
    expect(resolveAsk("slides", WEEKS, { week: 4 }, MATERIALS)).toEqual({
      kind: "lesson",
      lesson: { id: "w4-0", title: "Equivalent fractions", weekNumber: 4 },
      making: { kind: "material", type: "slide-deck", label: "Slide deck" },
    });
    expect(resolveAsk("make a lesson", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ id: "w10-0" }, { id: "w10-1" }],
    });
  });

  it("reads an ask about the week the box shows as about the lesson the box names", () => {
    expect(resolveAsk("make a lesson", WEEKS, { week: 10, lessonId: "w10-1" }, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w10-1" },
    });
    expect(resolveAsk("slides for week 4", WEEKS, { week: 10, lessonId: "w10-1" }, MATERIALS)).toMatchObject({
      kind: "lesson",
      lesson: { id: "w4-0" },
    });
  });

  it("reads the week the box shows when the scheme has only that week", () => {
    expect(resolveAsk("slides for this week", [WEEKS[2]], { week: 10 }, MATERIALS)).toMatchObject({
      kind: "choose",
      lessons: [{ id: "w10-0" }, { id: "w10-1" }],
    });
  });

  it("does not offer a material the class cannot make", () => {
    expect(resolveAsk("lesson note on rounding", WEEKS, { week: 10 }, MATERIALS)).toMatchObject({
      making: { kind: "plan" },
    });
  });
});

describe("askHref", () => {
  const lesson = { id: "w3-0", title: "LCM of whole numbers", weekNumber: 3 };
  const slides = { kind: "material", type: "slide-deck", label: "Slide deck" } as const;

  it("asks the lesson's chat in her words, or says what she chose", () => {
    expect(askedFor(lesson, slides, "slides on LCM")).toBe("slides on LCM");
    expect(askedFor(lesson, { kind: "plan" }, "")).toBe("Plan LCM of whole numbers");
    expect(askedFor(lesson, slides, "")).toBe("Make the slide deck");
    expect(askHref(lesson, "slides on LCM")).toBe(lessonChatAsking("w3-0", "slides on LCM"));
  });
});
