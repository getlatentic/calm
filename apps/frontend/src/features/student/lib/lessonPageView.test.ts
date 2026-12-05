import { describe, expect, it } from "vitest";

import type { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

import { findLesson, resolveLessonPage } from "./lessonPageView";

const lesson = {
  versionId: "v1",
  subject: "Maths",
  week: null,
  title: "Fractions",
  status: "not_released",
  pack: null,
} as unknown as SyllabusLesson;

describe("resolveLessonPage", () => {
  it("shows the skeleton only while loading without the lesson", () => {
    expect(resolveLessonPage(undefined, true)).toEqual({ kind: "loading" });
    expect(resolveLessonPage(undefined, false)).toEqual({ kind: "missing" });
  });

  it("shows the lesson even while a refetch is loading, with a dash for a missing week", () => {
    const view = resolveLessonPage(lesson, true);
    expect(view).toMatchObject({ kind: "lesson", eyebrow: "Maths · Week —", title: "Fractions" });
  });
});

describe("findLesson", () => {
  it("finds a lesson across subjects", () => {
    const subjects = [{ lessons: [] }, { lessons: [lesson] }] as never;
    expect(findLesson(subjects, "v1")).toBe(lesson);
    expect(findLesson(subjects, "x")).toBeUndefined();
  });
});
