import { expect, it } from "vitest";

import type { LessonStatus, SubjectSyllabus } from "../hooks/useStudentSyllabus";
import { lessonsToDo } from "./studentLessons";

const lesson = (title: string, status: LessonStatus) => ({ versionId: title, subject: "Maths", week: 1, title, status, pack: null });

it("keeps the lessons a learner can act on now, from every subject", () => {
  const subjects: SubjectSyllabus[] = [
    { subject: "Maths", lessons: [lesson("Fractions", "open"), lesson("Decimals", "generating"), lesson("Ratios", "ready")] },
    { subject: "Science", lessons: [lesson("Cells", "not_released"), lesson("Atoms", "awaiting_review")] },
  ];

  expect(lessonsToDo(subjects).map((each) => each.title)).toEqual(["Fractions", "Ratios"]);
});
