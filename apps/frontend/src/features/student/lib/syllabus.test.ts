import { expect, it } from "vitest";

import type { LessonVersionSummary } from "@/features/student/api/exitAssessment";

import { buildSubjects, lessonStatus, type SyllabusFacts } from "./syllabus";

const none: SyllabusFacts = {
  packByVersion: new Map(),
  packStatusByVersion: new Map(),
  submittedVersions: new Set(),
  releasedVersions: new Set(),
};

const lesson = (version_id: string, extra: Partial<LessonVersionSummary> = {}) =>
  ({
    plan_id: "p",
    version_id,
    session_id: "s",
    subject: "Maths",
    track: "t",
    grade: "g",
    status: "approved",
    week: 1,
    topic: "Fractions",
    ...extra,
  }) as LessonVersionSummary;

it("reads a lesson's status from its progress, furthest along first", () => {
  expect(lessonStatus("v", null, none)).toBe("not_released");
  expect(lessonStatus("v", null, { ...none, releasedVersions: new Set(["v"]) })).toBe("open");
  expect(lessonStatus("v", null, { ...none, submittedVersions: new Set(["v"]) })).toBe("generating");
  expect(lessonStatus("v", null, { ...none, packStatusByVersion: new Map([["v", "pending"]]) })).toBe(
    "awaiting_review",
  );
  expect(lessonStatus("v", null, { ...none, packStatusByVersion: new Map([["v", "approved"]]) })).toBe("ready");
});

it("groups approved lessons by subject, once per week and title, in week order", () => {
  const subjects = buildSubjects(
    [
      lesson("a", { week: 2 }),
      lesson("b", { week: 1 }),
      lesson("c", { week: 1 }),
      lesson("d", { subject: "Art" }),
      lesson("e", { status: "draft" }),
    ],
    none,
  );
  expect(subjects.map((s) => s.subject)).toEqual(["Art", "Maths"]);
  expect(subjects[1]?.lessons.map((l) => l.versionId)).toEqual(["b", "a"]);
});

it("names a lesson by subtopic, topic, or its week", () => {
  const subject = buildSubjects([lesson("a", { topic: null, subtopic: null, week: null })], none).at(0);
  expect(subject?.lessons[0]?.title).toBe("Week ?");
});
