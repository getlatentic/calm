import { describe, expect, it } from "vitest";

import { resolveResearchHome } from "./researchHomeView";

describe("resolveResearchHome", () => {
  it.each([
    ["research_manager", "researcher"],
    ["teacher", "teacher"],
    ["admin", "teacher"],
    ["rater", "rater"],
    ["student", "student"],
    ["anonymous", "noRole"],
    ["something_else", "noRole"],
  ])("%s opens the %s view", (role, kind) => {
    expect(resolveResearchHome(role).kind).toBe(kind);
  });
});
