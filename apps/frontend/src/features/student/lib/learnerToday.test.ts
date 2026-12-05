import { expect, it } from "vitest";

import type { SyllabusLesson } from "../hooks/useStudentSyllabus";

import { learnerToday } from "./studentLessons";

const lesson = (versionId: string, week: number, status: SyllabusLesson["status"]): SyllabusLesson => ({
  versionId,
  subject: "Mathematics",
  week,
  title: `Lesson ${versionId}`,
  status,
  pack: null,
});

it("a learner who joins late starts with the newest test, the older ones set aside", () => {
  const today = learnerToday([
    { subject: "Mathematics", lessons: [lesson("a", 1, "open"), lesson("b", 10, "open"), lesson("c", 4, "open")] },
  ]);
  expect(today.now?.versionId).toBe("b");
  expect(today.earlier.map((l) => l.versionId)).toEqual(["c", "a"]);
  expect(today.firstVisit).toBe(true);
});

it("with no test open, the newest note to read comes first, and the visit is not the first", () => {
  const today = learnerToday([
    {
      subject: "Mathematics",
      lessons: [lesson("a", 2, "ready"), lesson("b", 5, "ready"), lesson("c", 6, "awaiting_review")],
    },
  ]);
  expect(today.now?.versionId).toBe("b");
  expect(today.notes.map((l) => l.versionId)).toEqual(["a"]);
  expect(today.firstVisit).toBe(false);
});

it("nothing to do is nothing to show", () => {
  expect(learnerToday([{ subject: "Mathematics", lessons: [lesson("a", 1, "not_released")] }])).toEqual({
    now: null,
    notes: [],
    earlier: [],
    firstVisit: true,
  });
});
