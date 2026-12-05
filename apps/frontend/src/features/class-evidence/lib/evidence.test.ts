import { expect, it } from "vitest";

import type { ClassBand, ClassLearner } from "@/features/learners/types";

import { answeredLearners, evidenceCounts, evidenceRowFacts, filterChoices, filterEvidence } from "./evidence";

const learner = (name: string, band?: ClassBand): ClassLearner => ({
  student_id: name,
  full_name: name,
  notes_to_review: 0,
  notes_approved: 0,
  recent: [],
  weakest_objective: null,
  last_test: band ? { lesson_title: "Fractions", band, correct: 2, out_of: 5, taken_at: "2026-11-04T00:00:00Z" } : null,
});
const CLASS = [
  learner("Adaeze", "remediate"),
  learner("Funmi", "remediate"),
  learner("Ibrahim", "reinforce"),
  learner("Kelechi"),
];

it("counts each band, and those who have not answered", () => {
  expect(evidenceCounts(CLASS)).toEqual({ all: 4, remediate: 2, reinforce: 1, extend: 0, none: 1 });
});

it("narrows the list to a band, or to those who have not answered", () => {
  expect(filterEvidence(CLASS, "remediate").map((l) => l.full_name)).toEqual(["Adaeze", "Funmi"]);
  expect(filterEvidence(CLASS, "none").map((l) => l.full_name)).toEqual(["Kelechi"]);
  expect(filterEvidence(CLASS, "all")).toHaveLength(4);
});

it("marks the chosen filter and gives each its count", () => {
  const choices = filterChoices("remediate", evidenceCounts(CLASS));
  expect(choices.filter((c) => c.isSelected).map((c) => c.key)).toEqual(["remediate"]);
  expect(choices.map((c) => c.count)).toEqual([4, 2, 1, 0, 1]);
});

it("says what a row shows for a learner who answered and one who did not", () => {
  expect(evidenceRowFacts(CLASS[0], "P-1")).toEqual({
    href: "/app/lessons/P-1/evidence/Adaeze",
    scored: "2 of 5",
    status: "Needs more practice",
  });
  expect(evidenceRowFacts(CLASS[3], "P-1")).toMatchObject({ scored: null, status: "Not answered" });
});

it("marks who has answered", () => {
  expect(answeredLearners(CLASS).map((l) => l.answered)).toEqual([true, true, true, false]);
});
