import { describe, expect, it } from "vitest";

import { classFacts, firstNameOf, learnerDisplayName, learnerLine, learnerTabLinks } from "./learnerPage";

describe("learnerDisplayName", () => {
  it("prefers the record, then the class list, then a placeholder", () => {
    expect(learnerDisplayName({ full_name: "A B" }, { full_name: "C D" })).toBe("A B");
    expect(learnerDisplayName(undefined, { full_name: "C D" })).toBe("C D");
    expect(learnerDisplayName(undefined, undefined)).toBe("Learner");
  });
});

describe("firstNameOf", () => {
  it("takes the first word", () => {
    expect(firstNameOf("Ada  Lovelace")).toBe("Ada");
  });
});

describe("learnerLine", () => {
  it("is empty until the record loads", () => {
    expect(learnerLine(undefined, "Maths")).toBeUndefined();
  });
  it("joins class or grade, subject and sign-in id, skipping what is missing", () => {
    expect(learnerLine({ class_name: "5A", grade: "5", sign_in_id: "u1" }, "Maths")).toBe("5A · Maths · Student ID u1");
    expect(learnerLine({ class_name: null, grade: "5", sign_in_id: null }, undefined)).toBe("5");
  });
});

describe("learnerTabLinks", () => {
  it("links each tab and marks the open one", () => {
    const tabs = [
      { tab: "overview", label: "Overview" },
      { tab: "lessons", label: "Lessons" },
    ];
    expect(learnerTabLinks("l1", tabs, "lessons")).toEqual([
      { href: "/app/learners/l1/overview", label: "Overview", active: false },
      { href: "/app/learners/l1/lessons", label: "Lessons", active: true },
    ]);
  });
});

describe("classFacts", () => {
  it("reads the notes, name and band the class list holds", () => {
    const inClass = { notes_to_review: 2, full_name: "Ada Obi", last_test: { band: "extend" } };
    expect(classFacts(inClass as never)).toEqual({ notesToReview: 2, whose: "Ada Obi", band: "extend" });
  });

  it("has nothing for a learner outside the class list", () => {
    expect(classFacts(undefined)).toEqual({ notesToReview: 0, whose: "", band: null });
  });
});
