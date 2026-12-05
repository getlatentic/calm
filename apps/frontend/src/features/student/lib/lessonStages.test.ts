import { expect, it } from "vitest";

import type { LessonStatus, SyllabusLesson } from "./syllabus";

import { lessonStages } from "./lessonStages";

const lesson = (status: LessonStatus, withPack = false) =>
  ({
    versionId: "v1",
    subject: "Maths",
    week: 1,
    title: "Fractions",
    status,
    pack: withPack ? { artefact_id: "a1", plan_version_id: "v1" } : null,
  }) as SyllabusLesson;

const states = (status: LessonStatus, withPack = false) =>
  lessonStages(lesson(status, withPack)).map((stage) => stage.state);

it("walks the three stages as the lesson moves on", () => {
  expect(states("not_released")).toEqual(["locked", "locked", "locked"]);
  expect(states("open")).toEqual(["now", "now", "locked"]);
  expect(states("generating")).toEqual(["done", "done", "waiting"]);
  expect(states("awaiting_review")).toEqual(["done", "done", "waiting"]);
  expect(states("ready", true)).toEqual(["done", "done", "now"]);
});

it("links the open assessment and the ready note", () => {
  expect(lessonStages(lesson("open"))[0]?.action?.href).toBe("/learn/exit-assessment?plan_version_id=v1");
  expect(lessonStages(lesson("ready", true))[2]?.action?.href).toBe("/learn/pack-runner?artefact_id=a1");
  expect(states("ready")[2]).toBe("locked");
});
