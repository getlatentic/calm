import { describe, expect, it } from "vitest";

import { daySubmission, initialDayFields, parseDayNumber } from "./daySubmission";

const day = { id: "d1", subtopic_title: "Halves", period_number: 3 };

describe("initialDayFields", () => {
  it("opens an edit with the lesson's own fields and an add blank", () => {
    expect(initialDayFields({ mode: "EDIT", day })).toEqual({ subtopicId: "Halves", dayNumber: 3 });
    expect(initialDayFields({ mode: "EDIT", day: { ...day, subtopic_title: null } }).subtopicId).toBe("");
    expect(initialDayFields({ mode: "ADD", weekId: "w1" })).toEqual({ subtopicId: "", dayNumber: 1 });
  });
});

describe("parseDayNumber", () => {
  it("reads a whole number and turns anything else into 0", () => {
    expect(parseDayNumber("4")).toBe(4);
    expect(parseDayNumber("")).toBe(0);
  });
});

describe("daySubmission", () => {
  it("adds to the week, putting an unnumbered lesson last", () => {
    expect(daySubmission({ mode: "ADD", weekId: "w1" }, { subtopicId: "s", dayNumber: 0 })).toEqual({
      kind: "add",
      weekId: "w1",
      payload: { period_number: 99, subtopic_id: "s" },
    });
  });

  it("updates the lesson being edited", () => {
    expect(daySubmission({ mode: "EDIT", day }, { subtopicId: "s", dayNumber: 2 })).toEqual({
      kind: "update",
      dayId: "d1",
      payload: { subtopic_id: "s", period_number: 2 },
    });
  });

  it("sends nothing without the week or the lesson", () => {
    expect(daySubmission({ mode: "ADD" }, { subtopicId: "s", dayNumber: 1 })).toBeNull();
    expect(daySubmission({ mode: "EDIT" }, { subtopicId: "s", dayNumber: 1 })).toBeNull();
  });
});
