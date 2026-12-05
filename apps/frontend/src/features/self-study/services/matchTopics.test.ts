import { describe, expect, it } from "vitest";

import type { Topic } from "@/features/self-study/api/selfStudy";

import { matchTopics } from "./matchTopics";

const topic = (title: string, parent: null | string = null): Topic => ({
  plan_version_id: title,
  title,
  topic: parent,
  subject: "Mathematics",
  grade: "JSS1",
  term: "First Term",
  week: 1,
});

const TOPICS = [
  topic("Equivalent fractions", "Fractions"),
  topic("Mixed fractions", "Fractions"),
  topic("LCM of whole numbers"),
  topic("Trillions"),
];

describe("matchTopics", () => {
  it("finds every lesson that shares a word, singular or plural", () => {
    expect(matchTopics("I keep mixing up which fraction is bigger", TOPICS).map((t) => t.title)).toEqual([
      "Equivalent fractions",
      "Mixed fractions",
    ]);
  });

  it("ranks the lesson sharing most words first", () => {
    expect(matchTopics("equivalent fractions please", TOPICS)[0]?.title).toBe("Equivalent fractions");
  });

  it("matches nothing for a topic outside the lessons", () => {
    expect(matchTopics("Can you teach me algebra?", TOPICS)).toEqual([]);
    expect(matchTopics("help", TOPICS)).toEqual([]);
  });
});
