import { expect, it } from "vitest";

import type { ClassworkCoverage, ManualClassworkContext } from "./api/manualClasswork";

import {
  coverageHeading,
  gapsText,
  lessonHeading,
  lessonSubline,
  objectiveLabel,
  objectivesToTagText,
} from "./classworkText";

it("heads the report with its item and objective counts, singular and plural", () => {
  const coverage = { total_items: 1, objectives: [{}, {}] } as ClassworkCoverage;
  expect(coverageHeading(coverage)).toBe("Saved — 1 item across 2 objectives");
});

it("warns about objectives without items", () => {
  expect(gapsText(1)).toBe(
    "1 objective have no classwork — those objectives won't be diagnosed. Add items, or continue if that's intended.",
  );
  expect(gapsText(2)).toContain("2 objectives have");
});

it("names an objective by its text, else its id", () => {
  const objective = { lesson_objective_id: "O-1" } as Parameters<typeof objectiveLabel>[1];
  expect(objectiveLabel(new Map([["O-1", "Add fractions"]]), objective)).toBe("Add fractions");
  expect(objectiveLabel(new Map(), objective)).toBe("O-1");
  expect(objectiveLabel(new Map([["O-1", null]]), objective)).toBe("O-1");
});

it("names the lesson by subtopic, else topic, and lists subject and topic", () => {
  const lesson = (fields: Partial<ManualClassworkContext>) => fields as ManualClassworkContext;
  expect(lessonHeading(lesson({ subtopic: "LCM", topic: "Numbers" }))).toBe("LCM");
  expect(lessonHeading(lesson({ subtopic: "", topic: "Numbers" }))).toBe("Numbers");
  expect(lessonSubline(lesson({ subject: "Maths", topic: "Numbers" }))).toBe("Maths · Numbers");
  expect(lessonSubline(lesson({ subject: null, topic: "Numbers" }))).toBe("Numbers");
});

it("counts objectives to tag", () => {
  expect(objectivesToTagText(1)).toBe("1 objective to tag your items to.");
  expect(objectivesToTagText(3)).toBe("3 objectives to tag your items to.");
});
