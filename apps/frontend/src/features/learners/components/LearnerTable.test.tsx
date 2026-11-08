// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";

import type { LearnerProfile } from "../types";
import { LearnerTable } from "./LearnerTable";

afterEach(cleanup);

const ADAEZE: LearnerProfile = { student_id: "ST-1", full_name: "Adaeze O.", grade: "JSS1", track: "General" };

function renderTable(learners: LearnerProfile[], isLoading = false) {
  return render(
    <MemoryRouter>
      <LearnerTable learners={learners} isLoading={isLoading} />
    </MemoryRouter>,
  );
}

it("opens a learner from the name, with no button on the row", () => {
  renderTable([ADAEZE]);

  expect(screen.getByRole("link", { name: "Adaeze O." }).getAttribute("href")).toBe(
    "/research/teacher/learners/ST-1",
  );
  expect(screen.queryByRole("button")).toBeNull();
});

it("names each column once", () => {
  renderTable([ADAEZE]);

  const headings = screen.getAllByRole("columnheader").map((heading) => heading.textContent);

  expect(new Set(headings).size).toBe(headings.length);
});

it("says so when a search leaves nobody", () => {
  renderTable([]);

  expect(screen.getByText(/No learners to show/)).toBeTruthy();
});
