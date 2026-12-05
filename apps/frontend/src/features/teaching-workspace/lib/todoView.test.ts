import { describe, expect, it } from "vitest";

import { resolveTodoView, type TodoInput } from "./todoView";

const lesson = {
  lesson_period_id: "p1",
  lesson_title: "Fractions",
  under_research_study: true,
  week_number: 2,
  period_number: 3,
};

const base: TodoInput = {
  workspace: { name: "JSS1 Maths", subject_name: "Maths" },
  workspaceLoading: false,
  isLoading: false,
  isError: false,
  todo: [lesson],
  lessonCount: 5,
};

describe("resolveTodoView", () => {
  it("lists the lessons that need a plan with a summary and a study badge", () => {
    const view = resolveTodoView(base);
    expect(view).toMatchObject({
      subtitle: "JSS1 Maths · Maths",
      showLessons: true,
      showNoWorkspace: false,
      summary: "1 of 5 lessons still need a plan.",
      allCaughtUp: false,
    });
    expect(view.rows[0]).toMatchObject({ id: "p1", title: "Fractions", showBadge: true, when: "Week 2 · Period 3" });
  });

  it("tells a teacher without a workspace once the workspace has loaded", () => {
    expect(resolveTodoView({ ...base, workspace: null })).toMatchObject({ showNoWorkspace: true, showLessons: false });
    expect(resolveTodoView({ ...base, workspace: null, workspaceLoading: true }).showNoWorkspace).toBe(false);
  });

  it("hides the lessons while loading and reports errors", () => {
    expect(resolveTodoView({ ...base, isLoading: true })).toMatchObject({ showLoading: true, showLessons: false });
    expect(resolveTodoView({ ...base, isError: true }).showError).toBe(true);
  });

  it("is all caught up with nothing to plan", () => {
    expect(resolveTodoView({ ...base, todo: [] })).toMatchObject({ allCaughtUp: true, hasRows: false });
  });
});
