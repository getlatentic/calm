import { describe, expect, it } from "vitest";

import type { WeekRow } from "@/features/class-landing/lib/weeks";

import { lessonChatAsking } from "@/features/agent-chat/lib/chatPaths";

import { homeIdeas } from "./homeIdeas";

const week = (number: number, lessons: string[], current = false): WeekRow => ({
  id: `w${number}`,
  number,
  title: `Week ${number}`,
  startsOn: null,
  current,
  waiting: 0,
  lessons: lessons.map((lesson, index) => ({ id: `w${number}-${index}`, title: lesson, waiting: null })),
});

const WEEKS = [
  week(9, ["Dividing fractions"]),
  week(10, ["Rounding", "Estimating sums"], true),
  week(11, ["Revision"]),
];
const MATERIALS = [
  { type: "class-test", label: "Class test" },
  { type: "slide-deck", label: "Slide deck" },
];
const none = { approved: new Set<string>(), drafted: new Set<string>(), made: new Map<string, Set<string>>() };

describe("homeIdeas", () => {
  it("leads a new teacher with this week's first lesson, then the rest of the week, then next week", () => {
    const ideas = homeIdeas({ weeks: WEEKS, materials: MATERIALS, ...none });
    expect(ideas.map((idea) => [idea.title, idea.detail, idea.thisWeek])).toEqual([
      ["Week 10 · Rounding", "Write the lesson plan", true],
      ["Week 10 · Estimating sums", "Write the lesson plan", true],
      ["Week 11 · Revision", "Write the lesson plan", false],
    ]);
    expect([ideas[0].href, ideas[0].lessonId]).toEqual([
      lessonChatAsking("w10-0", "Write the lesson plan for Rounding"),
      "w10-0",
    ]);
  });

  it("follows the week the teacher chose, not the one they are teaching", () => {
    const ideas = homeIdeas({ weeks: WEEKS, week: WEEKS[0], materials: MATERIALS, ...none });
    expect(ideas.map((idea) => [idea.title, idea.thisWeek])).toEqual([
      ["Week 9 · Dividing fractions", false],
      ["Week 10 · Rounding", true],
    ]);
  });

  it("offers only the materials a lesson with an approved plan does not have yet", () => {
    const ideas = homeIdeas({
      weeks: WEEKS,
      materials: MATERIALS,
      approved: new Set(["w10-0"]),
      drafted: new Set(),
      made: new Map([["w10-0", new Set(["class-test"])]]),
    });
    expect(ideas.map((idea) => [idea.title, idea.detail])).toEqual([
      ["Week 10 · Estimating sums", "Write the lesson plan"],
      ["Week 10 · Rounding", "Make the slide deck"],
      ["Week 11 · Revision", "Write the lesson plan"],
    ]);
    expect(ideas[1].href).toBe(lessonChatAsking("w10-0", "Make the slide deck for Rounding"));
  });

  it("leaves a drafted plan to the review list, and keeps to four ideas", () => {
    const ideas = homeIdeas({
      weeks: [week(10, ["A", "B", "C", "D", "E"], true)],
      materials: MATERIALS,
      approved: new Set(),
      drafted: new Set(["w10-0"]),
      made: new Map(),
    });
    expect(ideas.map((idea) => idea.title)).toEqual(["Week 10 · B", "Week 10 · C", "Week 10 · D", "Week 10 · E"]);
  });

  it("without a current week, starts from the first week with a lesson to plan", () => {
    const ideas = homeIdeas({ weeks: [week(1, ["One"]), week(2, ["Two"])], materials: MATERIALS, ...none });
    expect(ideas.map((idea) => [idea.title, idea.thisWeek])).toEqual([
      ["Week 1 · One", false],
      ["Week 2 · Two", false],
    ]);
  });
});
