import { expect, it } from "vitest";

import type { StudyLearnerResult, StudySource } from "../api/studyResults";

import { learnerCount, misconceptionSuffix, sourceOptions } from "./studyResultText";

const learner = (objectives: { misconceptions: string[] }[]) => ({ objectives }) as unknown as StudyLearnerResult;

it("counts learners in the singular and plural", () => {
  expect(learnerCount(1)).toBe("1 learner");
  expect(learnerCount(0)).toBe("0 learners");
  expect(learnerCount(12)).toBe("12 learners");
});

it("lists each misconception once, and says nothing when there are none", () => {
  expect(misconceptionSuffix(learner([{ misconceptions: ["A", "B"] }, { misconceptions: ["A"] }]))).toBe(" · A, B");
  expect(misconceptionSuffix(learner([{ misconceptions: [] }]))).toBe("");
});

it("offers each source by its lesson and learner count", () => {
  const source = { plan_version_id: "V-1", lesson_title: "Fractions", learners: 1, fits: true } as StudySource;
  expect(sourceOptions([source])).toEqual([{ value: "V-1", label: "Fractions · 1 learner" }]);
});
