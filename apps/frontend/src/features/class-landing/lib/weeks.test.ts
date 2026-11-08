import { expect, it } from "vitest";

import type { TermClassSubject } from "@/features/curriculum/hooks/useSchemeOfWork";
import type { TeachingWorkspace } from "@/features/teaching-workspace/types";

import { lessonCountText, termsOf, weekRows } from "./weeks";

const scheme = {
  weeks: [
    {
      id: "W2",
      week_number: 2,
      title: "Mixed numbers",
      lesson_periods: [
        { id: "P2", period_number: 2, title: null, subtopic_title: null },
        { id: "P1", period_number: 1, title: null, subtopic_title: "Mixed fractions" },
      ],
    },
    { id: "W1", week_number: 1, title: "Fractions", lesson_periods: [] },
  ],
} as unknown as TermClassSubject;

it("lists the weeks in order, each with its lessons in order", () => {
  const rows = weekRows(scheme);

  expect(rows.map((row) => row.number)).toEqual([1, 2]);
  expect(rows[1].lessons.map((lesson) => lesson.title)).toEqual(["Mixed fractions", "Lesson 2"]);
});

it("counts lessons in the singular and the plural", () => {
  expect(lessonCountText(1)).toBe("1 lesson");
  expect(lessonCountText(3)).toBe("3 lessons");
  expect(lessonCountText(0)).toBe("0 lessons");
});

it("finds the other terms of the same class and subject", () => {
  const ws = (id: string, class_id: string, subject_code: string, term: string) =>
    ({ id, class_id, subject_code, term }) as unknown as TeachingWorkspace;
  const first = ws("a", "C1", "MTH", "First Term");
  const all = [first, ws("b", "C1", "MTH", "Second Term"), ws("c", "C2", "MTH", "First Term"), ws("d", "C1", "ENG", "First Term")];

  expect(termsOf(all, first).map((w) => w.id)).toEqual(["a", "b"]);
  expect(termsOf(all, null)).toEqual([]);
});
