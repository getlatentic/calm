import { describe, expect, it } from "vitest";

import { contextLine } from "./syntheticContextLine";

describe("contextLine", () => {
  it("says the context is unavailable when nothing is known", () => {
    expect(contextLine(undefined)).toBe("Lesson context unavailable");
    expect(contextLine({ schoolName: null, className: "" })).toBe("Lesson context unavailable");
  });

  it("joins the known parts without blanks or repeats", () => {
    expect(contextLine({ schoolName: "A", className: "JSS1", subjectName: "A", term: "T1" })).toBe("A · JSS1 · T1");
  });

  it("adds the lesson title after the parts", () => {
    expect(contextLine({ subjectName: "Maths", lessonTitle: "Fractions" })).toBe("Maths — Fractions");
    expect(contextLine({ lessonTitle: "Fractions" })).toBe("Lesson context unavailable — Fractions");
  });
});
