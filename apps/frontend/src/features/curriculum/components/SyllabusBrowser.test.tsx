// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { SchemeOfWork, TermClassSubject } from "../hooks/useSchemeOfWork";
import { SyllabusBrowser } from "./SyllabusBrowser";

const data = vi.hoisted(() => ({
  scheme: { current: undefined as TermClassSubject | undefined, loading: false },
  plans: { current: [] as { plan_id: string; session_id: string }[] },
}));
vi.mock("../hooks/useSchemeOfWork", () => ({
  useSchemeOfWork: () => ({ data: data.scheme.current, isLoading: data.scheme.loading }),
}));
vi.mock("../hooks/useCoursePlanStatuses", () => ({
  useCoursePlanStatuses: () => ({ data: data.plans.current }),
}));
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ currentWorkspace: { term_class_subject_id: "tcs-1" }, teacherId: "t-1" }),
}));

const week = (number: number, title: string, days: [string, string][]): SchemeOfWork => ({
  id: `week-${number}`,
  term_class_subject_id: "tcs-1",
  week_number: number,
  title,
  objectives: null,
  lesson_periods: days.map(([id, subtopic], index) => ({
    id,
    scheme_of_work_id: `week-${number}`,
    period_number: index + 1,
    title: subtopic,
    subtopic_id: null,
    subtopic_title: subtopic,
  })),
});

beforeEach(() => {
  data.scheme.loading = false;
  data.plans.current = [];
  data.scheme.current = {
    id: "tcs-1",
    course_id: "c-1",
    term: "Term 1",
    year: "2026",
    weeks: [
      week(1, "Fractions", [["d-halves", "Halves"], ["d-thirds", "Thirds"]]),
      week(2, "Decimals", [["d-tenths", "Tenths"]]),
    ],
  };
});
afterEach(cleanup);

const noop = () => undefined;

it("opens week 1 first and opens another week from its header button", () => {
  render(<SyllabusBrowser onSessionSelect={noop} />);

  expect(screen.getByRole("button", { name: "Fractions" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: "Decimals" }).getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByText("Tenths")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Decimals" }));

  expect(screen.getByRole("button", { name: "Decimals" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByText("Tenths")).toBeTruthy();
});

it("opens the week of the selected lesson", () => {
  render(<SyllabusBrowser onSessionSelect={noop} selectedSessionId="d-tenths" />);

  expect(screen.getByRole("button", { name: "Decimals" }).getAttribute("aria-expanded")).toBe("true");
});

it("picks a lesson with the plan it already has", () => {
  data.plans.current = [{ plan_id: "P-1", session_id: "d-thirds" }];
  const picked = vi.fn();
  render(<SyllabusBrowser onSessionSelect={picked} />);

  fireEvent.click(screen.getByRole("button", { name: /Thirds/ }));

  expect(picked).toHaveBeenCalledWith({
    term: "Term 1",
    week: 1,
    session_id: "d-thirds",
    topic: "Fractions",
    subtopic_title: "Thirds",
    existingPlanId: "P-1",
  });
});

it("says when the class has no syllabus and while it loads", () => {
  data.scheme.current = undefined;
  const { rerender } = render(<SyllabusBrowser onSessionSelect={noop} />);
  expect(screen.getByText("No curriculum found for this course/term.")).toBeTruthy();

  data.scheme.loading = true;
  rerender(<SyllabusBrowser onSessionSelect={noop} />);
  expect(screen.getByRole("status", { name: "Loading the syllabus" })).toBeTruthy();
});

it("edits a lesson from its row or its pencil, and deletes it only once confirmed", () => {
  const edit = vi.fn();
  const remove = vi.fn();
  render(
    <SyllabusBrowser
      isEditable
      onSessionSelect={noop}
      onEditDay={edit}
      onDeleteDay={remove}
      onAddDay={noop}
      onEditWeek={noop}
    />
  );
  const [halves] = screen.getAllByTestId("session-item");

  fireEvent.click(within(halves).getByRole("button", { name: /Halves/ }));
  fireEvent.click(within(halves).getByRole("button", { name: "Edit session" }));
  expect(edit).toHaveBeenCalledTimes(2);
  expect(edit).toHaveBeenLastCalledWith({ id: "d-halves", subtopic_title: "Halves", period_number: 1 });

  fireEvent.click(within(halves).getByRole("button", { name: "Delete session" }));
  fireEvent.click(screen.getByRole("button", { name: "Keep it" }));
  expect(remove).not.toHaveBeenCalled();
  fireEvent.click(within(halves).getByRole("button", { name: "Delete session" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete it" }));
  expect(remove).toHaveBeenCalledWith("d-halves");
});

it("adds a session to a week and edits a week without toggling it", () => {
  const add = vi.fn();
  const editWeek = vi.fn();
  render(
    <SyllabusBrowser
      isEditable
      onSessionSelect={noop}
      onAddDay={add}
      onEditWeek={editWeek}
      onEditDay={noop}
    />
  );

  fireEvent.click(screen.getByRole("button", { name: "Add Session to Week 1" }));
  fireEvent.click(screen.getAllByTestId("week-edit-btn")[0]);

  expect(add).toHaveBeenCalledWith("week-1", 1);
  expect(editWeek).toHaveBeenCalledWith("week-1", "Fractions");
  expect(screen.getByRole("button", { name: "Fractions" }).getAttribute("aria-expanded")).toBe("true");
});
