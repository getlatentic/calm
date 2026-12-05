import { describe, expect, it } from "vitest";

import { coreSubjectsOf, keepCoreSubjects, subjectSummaryOf, toggleCorePick } from "./learnerSubjects";

const CATALOG = {
  fields_of_study: { Science: ["Maths", "Physics"] },
  core_compulsory_subjects: ["English", "One Trade Subject"],
};

describe("coreSubjectsOf", () => {
  it("offers a field's subjects, and none before a field is chosen", () => {
    expect(coreSubjectsOf(CATALOG, "Science")).toEqual(["Maths", "Physics"]);
    expect(coreSubjectsOf(CATALOG, "")).toEqual([]);
    expect(coreSubjectsOf(undefined, "Science")).toEqual([]);
  });
});

describe("subjectSummaryOf", () => {
  it("lists compulsory, core and trade subjects without the trade placeholder", () => {
    expect(subjectSummaryOf(CATALOG, ["Maths"], "Catering")).toEqual(["English", "Maths", "Catering"]);
  });

  it("is empty until the catalog loads", () => {
    expect(subjectSummaryOf(undefined, ["Maths"], "")).toEqual([]);
  });
});

describe("toggleCorePick", () => {
  it("drops a picked subject", () => {
    expect(toggleCorePick(["A", "B"], "A")).toEqual({ kind: "removed", subjects: ["B"] });
  });

  it("adds a subject while there is room", () => {
    expect(toggleCorePick(["A"], "B")).toEqual({ kind: "added", subjects: ["A", "B"] });
  });

  it("says the picks are full at three", () => {
    expect(toggleCorePick(["A", "B", "C"], "D")).toEqual({ kind: "full" });
  });
});

describe("keepCoreSubjects", () => {
  it("keeps the picks the new field offers", () => {
    expect(keepCoreSubjects(["Maths", "Art"], ["Maths", "Physics"])).toEqual(["Maths"]);
  });
});
