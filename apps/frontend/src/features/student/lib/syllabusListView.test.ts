import { expect, it } from "vitest";

import type { SyllabusLesson } from "@/features/student/hooks/useStudentSyllabus";

import { resolveSyllabusList } from "./syllabusListView";

const lesson = { versionId: "v1" } as SyllabusLesson;

it("waits while loading, even when lessons are held", () => {
  expect(resolveSyllabusList([], true)).toEqual({ kind: "loading" });
  expect(resolveSyllabusList([lesson], true)).toEqual({ kind: "loading" });
});

it("is empty when there are no lessons", () => {
  expect(resolveSyllabusList([], false)).toEqual({ kind: "empty" });
});

it("carries the lessons in the order given", () => {
  expect(resolveSyllabusList([lesson], false)).toEqual({ kind: "lessons", lessons: [lesson] });
});
