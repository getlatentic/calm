import { expect, it } from "vitest";

import { lessonHeading } from "./lessonHeading";

it("names the lesson, then its class, subject and week", () => {
  const heading = lessonHeading(
    { class_name: "JSS1", subject_name: "Mathematics" },
    { title: "Millions and billions", week: 1 },
  );
  expect(heading).toEqual({ title: "Millions and billions", place: "JSS1 Mathematics · Week 1" });
});

it("still names something while the lesson or class is read", () => {
  expect(lessonHeading(null, null)).toEqual({ title: "Lesson", place: "" });
});
