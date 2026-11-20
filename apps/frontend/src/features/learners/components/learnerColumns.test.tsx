// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { DataTable } from "@/shared/components/data-table/DataTable";

import type { ClassLearner } from "../types";
import { LEARNER_COLUMNS } from "./learnerColumns";

// jsdom lays nothing out; the virtualizer needs a scroll box with a height to fill.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(400);
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(600);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ADAEZE: ClassLearner = {
  student_id: "ST-1",
  full_name: "Adaeze O.",
  last_test: {
    lesson_title: "Mixed fractions",
    band: "remediate",
    correct: 2,
    out_of: 5,
    taken_at: "2026-11-04T00:00:00Z",
  },
  notes_to_review: 1,
  notes_approved: 0,
  recent: [
    { band: "reinforce", correct: 6, out_of: 10 },
    { band: "remediate", correct: 2, out_of: 5 },
  ],
  weakest_objective: "Add fractions with unlike denominators",
};
const KELECHI: ClassLearner = {
  student_id: "ST-2",
  full_name: "Kelechi N.",
  last_test: null,
  notes_to_review: 0,
  notes_approved: 0, recent: [], weakest_objective: null,
};

function renderTable(learners: ClassLearner[]) {
  const view = learners.length ? { state: "rows" as const, rows: learners } : { state: "empty" as const, message: "No learners to show." };
  return render(
    <MemoryRouter>
      <DataTable label="Learners" columns={LEARNER_COLUMNS} view={view} getRowId={(learner) => learner.student_id} />
    </MemoryRouter>,
  );
}

it("opens a learner from the name, with no button on the row", () => {
  renderTable([ADAEZE]);

  expect(
    screen.getByRole("link", { name: "Adaeze O." }).getAttribute("href"),
  ).toBe("/app/learners/ST-1");
  expect(screen.queryByRole("button")).toBeNull();
});

it("names each column once", () => {
  renderTable([ADAEZE]);

  const headings = screen
    .getAllByRole("columnheader")
    .map((heading) => heading.textContent);

  expect(new Set(headings).size).toBe(headings.length);
});

it("says so when a search leaves nobody", () => {
  renderTable([]);

  expect(screen.getByText(/No learners to show/)).toBeTruthy();
});

it("shows the band in words, the score, what they most need, and which way they are going", () => {
  renderTable([ADAEZE]);

  expect(screen.getByText("Needs more practice")).toBeTruthy();
  expect(screen.getByText("2 of 5")).toBeTruthy();
  expect(screen.getByText("Add fractions with unlike denominators")).toBeTruthy();
  expect(screen.getByRole("img", { name: "Going down" })).toBeTruthy();
});

it("says a learner has not been tested rather than leaving the cells empty", () => {
  renderTable([KELECHI]);

  expect(screen.getByText("Not tested yet")).toBeTruthy();
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
});

it("says where a learner's notes stand", () => {
  renderTable([
    ADAEZE,
    {
      ...ADAEZE,
      student_id: "ST-3",
      full_name: "Ibrahim S.",
      notes_to_review: 0,
      notes_approved: 2, recent: [], weakest_objective: null,
    },
    KELECHI,
  ]);

  expect(screen.getByText("1 to review")).toBeTruthy();
  expect(screen.getByText("All approved")).toBeTruthy();
  expect(screen.getByText("No notes yet")).toBeTruthy();
});
