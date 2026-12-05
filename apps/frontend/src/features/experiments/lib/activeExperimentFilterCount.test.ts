import { expect, it } from "vitest";

import { activeExperimentFilterCount } from "./experiments";

const NONE = {
  schoolId: "",
  teacherWorkspaceId: "",
  experimentCode: "",
  query: "",
  hypothesis: "",
  status: "",
} as const;

it("counts the filters that narrow the list, not the search or a locked hypothesis", () => {
  expect(activeExperimentFilterCount({ ...NONE, query: "fractions" })).toBe(0);
  expect(activeExperimentFilterCount({ ...NONE, schoolId: "s1", status: "failed" })).toBe(2);
  expect(activeExperimentFilterCount({ ...NONE, hypothesis: "H1" })).toBe(1);
  expect(activeExperimentFilterCount({ ...NONE, hypothesis: "H1" }, "H1")).toBe(0);
});
