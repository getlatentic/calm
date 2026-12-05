import { describe, expect, it } from "vitest";

import type { LessonPeriod, SchemeOfWork } from "../hooks/useSchemeOfWork";

import { openWeek, planBySession, rowState, sessionPick, weekOfSession } from "./syllabusView";

const day = (id: string, subtopic: null | string = null): LessonPeriod => ({
  id,
  scheme_of_work_id: "w",
  period_number: 1,
  title: null,
  subtopic_id: null,
  subtopic_title: subtopic,
});

const week = (number: number, title: string, days: LessonPeriod[]): SchemeOfWork => ({
  id: `week-${number}`,
  term_class_subject_id: "tcs",
  week_number: number,
  title,
  objectives: null,
  lesson_periods: days,
});

describe("planBySession", () => {
  it("keeps the first plan listed for a lesson", () => {
    const byLesson = planBySession([
      { session_id: "a", plan_id: "P1" },
      { session_id: "a", plan_id: "P2" },
      { session_id: "b", plan_id: "P3" },
    ]);

    expect([...byLesson]).toEqual([
      ["a", "P1"],
      ["b", "P3"],
    ]);
  });

  it("is empty before the plans arrive", () => {
    expect(planBySession(undefined).size).toBe(0);
  });
});

describe("weekOfSession", () => {
  const weeks = [week(1, "Fractions", [day("a")]), week(2, "Decimals", [day("b")])];

  it("finds the week that holds the lesson", () => {
    expect(weekOfSession(weeks, "b")).toBe(2);
  });

  it("finds none for no lesson or an unknown one", () => {
    expect(weekOfSession(weeks, undefined)).toBeUndefined();
    expect(weekOfSession(weeks, "zzz")).toBeUndefined();
  });
});

describe("sessionPick", () => {
  const fractions = week(3, "Fractions", [day("a", "Halves")]);

  it("names the term, week, topic and subtopic", () => {
    expect(sessionPick("Term 1", fractions, fractions.lesson_periods[0], undefined)).toEqual({
      term: "Term 1",
      week: 3,
      session_id: "a",
      topic: "Fractions",
      subtopic_title: "Halves",
    });
  });

  it("carries the existing plan only when there is one", () => {
    expect(sessionPick("Term 1", fractions, fractions.lesson_periods[0], "P1")).toMatchObject({
      existingPlanId: "P1",
    });
  });
});

describe("rowState", () => {
  it("shows editing rows as neither open nor planned", () => {
    expect(rowState({ isSelected: true, hasPlan: true, isEditable: true })).toEqual({
      open: false,
      planned: false,
    });
  });

  it("keeps a lesson that is both open and planned both", () => {
    expect(rowState({ isSelected: true, hasPlan: true, isEditable: false })).toEqual({
      open: true,
      planned: true,
    });
  });

  it("shows an unplanned, unselected lesson as neither", () => {
    expect(rowState({ isSelected: false, hasPlan: false, isEditable: false })).toEqual({
      open: false,
      planned: false,
    });
  });
});

describe("openWeek", () => {
  const weeks = [
    { week_number: 2, lesson_periods: [{ id: "a" }] },
    { week_number: 3, lesson_periods: [{ id: "b" }] },
  ] as unknown as Parameters<typeof openWeek>[0];

  it("opens the week the person chose for this lesson, even when they closed it", () => {
    expect(openWeek(weeks, "a", { session: "a", week: 3 })).toBe(3);
    expect(openWeek(weeks, "a", { session: "a", week: null })).toBeNull();
  });

  it("falls back to the lesson's week, then week 1", () => {
    expect(openWeek(weeks, "b", { session: "a", week: 2 })).toBe(3);
    expect(openWeek(weeks, undefined, null)).toBe(1);
  });
});
