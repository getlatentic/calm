import { describe, expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { focusLesson, focusWeek, lessonHref, weekHref, weekLabel } from "./focusWeek";

const week = (number: number, startsOn: null | string = null): WeekRow => ({
  id: `w${number}`,
  number,
  title: `Topic ${number}`,
  startsOn,
  current: false,
  waiting: 0,
  lessons: [],
});

const WEEKS = [week(1), week(2, "21 Sep"), week(3)];

describe("focusWeek", () => {
  it("is the chosen week, else the teaching week when none or an unknown one is chosen", () => {
    expect(focusWeek(WEEKS, "3", WEEKS[0])).toBe(WEEKS[2]);
    expect(focusWeek(WEEKS, null, WEEKS[0])).toBe(WEEKS[0]);
    expect(focusWeek(WEEKS, "99", WEEKS[0])).toBe(WEEKS[0]);
  });
});

describe("weekHref", () => {
  it("puts the chosen week in the address and keeps the other parameters", () => {
    expect(weekHref("/app/home", new URLSearchParams("tab=x"), WEEKS[2], WEEKS[0])).toBe("/app/home?tab=x&week=3");
  });

  it("drops the parameter for the teaching week", () => {
    expect(weekHref("/app/home", new URLSearchParams("week=3"), WEEKS[0], WEEKS[0])).toBe("/app/home");
  });
});

describe("weekLabel", () => {
  it("names the week, its topic and its start when the term has dates", () => {
    expect(weekLabel(WEEKS[0])).toBe("Week 1 · Topic 1");
    expect(weekLabel(WEEKS[1])).toBe("Week 2 · Topic 2 · 21 Sep");
  });
});

describe("the lesson the ask box names", () => {
  const first: WeekRow = {
    id: "w1",
    number: 1,
    title: "Whole numbers",
    startsOn: null,
    current: true,
    waiting: 0,
    lessons: [
      { id: "L1", title: "Millions and billions", waiting: null },
      { id: "L2", title: "Trillions", waiting: null },
    ],
  };

  it("is the one chosen in the shown week, else the week's first", () => {
    expect(focusLesson(first, "L2")).toEqual({ id: "L2", title: "Trillions", weekNumber: 1 });
    expect(focusLesson(first, "elsewhere")).toEqual({ id: "L1", title: "Millions and billions", weekNumber: 1 });
    expect(focusLesson(null, "L2")).toBeNull();
  });

  it("goes in the address unless it is the week's first, and a new week drops it", () => {
    const params = new URLSearchParams("lesson=L9");
    expect(lessonHref("/app/home", params, { week: first, lessonId: "L2" }, first)).toBe("/app/home?lesson=L2");
    expect(lessonHref("/app/home", params, { week: first, lessonId: "L1" }, first)).toBe("/app/home");
    expect(weekHref("/app/home", params, { ...first, number: 3 }, first)).toBe("/app/home?week=3");
  });
});
