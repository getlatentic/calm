import { describe, expect, it } from "vitest";

import { chooseWorkspace, NO_CHOICES, resolveDirectoryFilters } from "./directoryDefaults";

const WORKSPACES = [
  { teacher_workspace_id: "ws-1", class_id: "class-1", grade_level: "JSS1" },
  { teacher_workspace_id: "ws-2", class_id: "class-2", grade_level: "SS2" },
] as never[];

const CONTEXT = {
  experiment_id: "e",
  experiment_code: "EXP",
  school_id: "school-1",
  teacher_workspace_id: "ws-1",
  class_id: "class-1",
};

describe("resolveDirectoryFilters", () => {
  it("starts from the experiment's school, workspace, class and year", () => {
    const filters = resolveDirectoryFilters({
      choices: NO_CHOICES,
      context: CONTEXT,
      workspaces: WORKSPACES,
      workspaceParam: null,
    });
    expect(filters).toEqual({ schoolId: "school-1", workspaceId: "ws-1", classId: "class-1", grade: "JSS1" });
  });

  it("prefers the workspace named in the address to the experiment's", () => {
    const filters = resolveDirectoryFilters({
      choices: NO_CHOICES,
      context: CONTEXT,
      workspaces: WORKSPACES,
      workspaceParam: "ws-2",
    });
    expect(filters).toMatchObject({ workspaceId: "ws-2", classId: "class-2", grade: "SS2" });
  });

  it("keeps an empty class choice as 'all classes'", () => {
    const choices = { ...NO_CHOICES, class: "" };
    const filters = resolveDirectoryFilters({
      choices,
      context: CONTEXT,
      workspaces: WORKSPACES,
      workspaceParam: null,
    });
    expect(filters.classId).toBe("");
  });

  it("is empty with no choice, experiment or workspace", () => {
    const filters = resolveDirectoryFilters({
      choices: NO_CHOICES,
      context: undefined,
      workspaces: [],
      workspaceParam: null,
    });
    expect(filters).toEqual({ schoolId: "", workspaceId: "", classId: "", grade: "" });
  });
});

describe("chooseWorkspace", () => {
  it("hands the class and year back to the workspace", () => {
    const chosen = chooseWorkspace({ school: "s", workspace: null, class: "c", grade: "SS3" }, "ws-2");
    expect(chosen).toEqual({ school: "s", workspace: "ws-2", class: null, grade: null });
  });
});
