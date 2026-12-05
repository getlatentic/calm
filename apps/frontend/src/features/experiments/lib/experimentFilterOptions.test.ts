import { describe, expect, it } from "vitest";

import type { ExperimentWorkspaceOption } from "./experiments";

import { ALL_OPTION, experimentFilterFields, fromOption } from "./experimentFilterOptions";

const workspaces = [
  { school_id: "s1", school_name: "One", teacher_workspace_id: "w1", workspace_name: "W1" },
  { school_id: "s1", school_name: "One", teacher_workspace_id: "w2", workspace_name: "W2" },
  { school_id: "s2", school_name: "Two", teacher_workspace_id: "w3", workspace_name: "W3" },
] as ExperimentWorkspaceOption[];

describe("experimentFilterFields", () => {
  it("maps empty filters to the all option and empty text", () => {
    const fields = experimentFilterFields({}, workspaces);
    expect(fields.schoolValue).toBe(ALL_OPTION);
    expect(fields.workspaceValue).toBe(ALL_OPTION);
    expect(fields.hypothesisValue).toBe(ALL_OPTION);
    expect(fields.query).toBe("");
    expect(fields.schoolOptions.map((o) => o.value)).toEqual([ALL_OPTION, "s1", "s2"]);
    expect(fields.workspaceOptions).toHaveLength(4);
  });

  it("limits workspaces to the chosen school", () => {
    const fields = experimentFilterFields({ schoolId: "s2" }, workspaces);
    expect(fields.schoolValue).toBe("s2");
    expect(fields.workspaceOptions.map((o) => o.value)).toEqual([ALL_OPTION, "w3"]);
  });

  it("maps the all option back to empty", () => {
    expect(fromOption(ALL_OPTION)).toBe("");
    expect(fromOption("x")).toBe("x");
  });
});
