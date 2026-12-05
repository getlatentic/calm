// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";

import type { LearnerResults } from "../types";

import { learnerOverview } from "../lib/learnerOverview";
import { LearnerOverview } from "./LearnerOverview";

const RESULTS: LearnerResults = {
  student_id: "ST-1",
  full_name: "Chinedu Eze",
  tests: [
    {
      lesson_period_id: "p2",
      lesson_title: "Fractions 3",
      band: "remediate",
      correct: 3,
      out_of: 10,
      taken_at: "2026-11-10T00:00:00Z",
    },
    {
      lesson_period_id: "p1",
      lesson_title: "Fractions 2",
      band: "reinforce",
      correct: 6,
      out_of: 10,
      taken_at: "2026-11-03T00:00:00Z",
    },
  ],
  objectives: [
    {
      objective_text: "Students will be able to add fractions with unlike denominators",
      lesson_period_id: "p2",
      lesson_title: "Fractions 3",
      band: "remediate",
      correct: 1,
      out_of: 4,
    },
  ],
  lessons: [
    {
      lesson_period_id: "p2",
      lesson_title: "Fractions 3",
      correct: 3,
      out_of: 10,
      band: "remediate",
      revision_note: "to_review",
      revision_note_id: "N-2",
    },
  ],
};

const show = (results: LearnerResults) =>
  render(
    <MemoryRouter>
      <LearnerOverview firstName="Chinedu" overview={learnerOverview(results)} studentId="ST-1" />
    </MemoryRouter>,
  );

it("leads with the latest score, the change, the gaps and the note waiting", () => {
  show(RESULTS);

  expect(screen.getByText("3 of 10")).toBeTruthy();
  expect(screen.getByText("6 → 3")).toBeTruthy();
  expect(screen.getByText("Scores fell from 6 to 3 over the last 2 lessons.")).toBeTruthy();
  expect(screen.getByText("Add fractions with unlike denominators")).toBeTruthy();
  expect(screen.getByRole("link", { name: "See answers" }).getAttribute("href")).toBe("/app/lessons/p2/evidence/ST-1");
  expect(screen.getByRole("link", { name: "Review note" }).getAttribute("href")).toBe("/app/pack-reviews/N-2");
});

it("says what will show before the first test", () => {
  show({ ...RESULTS, tests: [], objectives: [], lessons: [] });

  expect(screen.getByText("No class test yet")).toBeTruthy();
});
