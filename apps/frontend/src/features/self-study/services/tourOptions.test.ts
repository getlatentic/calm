import { expect, it } from "vitest";

import type { Topic } from "@/features/self-study/api/selfStudy";

import { topicDetail, tourOptionsView } from "./tourOptions";

const topic = (id: string, grade: null | string, subject: null | string) =>
  ({ plan_version_id: id, title: id, topic: null, subject, grade, term: null, week: null }) as Topic;

it("joins the grade and subject that exist", () => {
  expect(topicDetail(topic("a", "Grade 9", "Biology"))).toBe("Grade 9 · Biology");
  expect(topicDetail(topic("a", null, "Biology"))).toBe("Biology");
  expect(topicDetail(topic("a", null, null))).toBeNull();
});

it("shows placeholders while loading", () => {
  expect(tourOptionsView([], true, null, 3)).toEqual({ kind: "loading", count: 3 });
});

it("offers the first few lessons and locks them all while one opens", () => {
  const topics = ["a", "b", "c", "d"].map((id) => topic(id, null, null));
  const view = tourOptionsView(topics, false, "b", 3);
  expect(view.kind === "topics" && view.options.map((option) => [option.id, option.disabled, option.opening])).toEqual([
    ["a", true, false],
    ["b", true, true],
    ["c", true, false],
  ]);
});
