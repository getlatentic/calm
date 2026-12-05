import { describe, expect, it } from "vitest";

import { resolveSchoolPage } from "./schoolPageView";

describe("resolveSchoolPage", () => {
  it("loads before anything else", () => {
    expect(resolveSchoolPage({ isLoading: true, isError: true, school: undefined }).kind).toBe("loading");
  });

  it("is not found on an error or a missing school", () => {
    expect(resolveSchoolPage({ isLoading: false, isError: true, school: { id: "s" } }).kind).toBe("notFound");
    expect(resolveSchoolPage({ isLoading: false, isError: false, school: undefined }).kind).toBe("notFound");
  });

  it("carries the school", () => {
    const school = { id: "s" };
    expect(resolveSchoolPage({ isLoading: false, isError: false, school })).toEqual({ kind: "school", school });
  });
});
