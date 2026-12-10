import { expect, it } from "vitest";

import type { GuestClass } from "../api/guestClass";

import { guestHomeFacts, guestSubtitle } from "./guestHome";

const period = (id: string, title: string, number: number) => ({
  id,
  period_number: number,
  scheme_of_work_id: "w",
  subtopic_id: null,
  subtopic_title: null,
  title,
});

const GUEST_CLASS: GuestClass = {
  class_name: "JSS1",
  subject_name: "Mathematics",
  term: "First Term",
  scheme: {
    id: "t",
    course_id: "c",
    term: "First Term",
    year: "2026",
    weeks: [
      {
        id: "w2",
        week_number: 2,
        title: "Reasoning",
        objectives: null,
        term_class_subject_id: "t",
        lesson_periods: [period("p3", "Quantitative reasoning", 1)],
      },
      {
        id: "w1",
        week_number: 1,
        title: "Whole Numbers - 1",
        objectives: null,
        term_class_subject_id: "t",
        lesson_periods: [period("p1", "Millions and billions", 1), period("p2", "Trillions", 2)],
      },
    ],
  },
};

it("names the class and term, and opens on the first week, as a new class's Home does", () => {
  const facts = guestHomeFacts(GUEST_CLASS);

  expect(facts.subtitle).toBe("JSS1 Mathematics, First Term");
  expect(facts.week?.number).toBe(1);
  expect(facts.ideas.map((idea) => idea.title)).toContain("Week 1 · Millions and billions");
});

it("holds the line under the heading blank while looking, and says what a guest gets if the class is unknown", () => {
  expect(guestSubtitle(null, true)).toBe("\u00a0");
  expect(guestSubtitle(null, false)).toBe("Lesson plans, slides and class tests.");
  expect(guestSubtitle(guestHomeFacts(GUEST_CLASS), false)).toBe("JSS1 Mathematics, First Term");
});
