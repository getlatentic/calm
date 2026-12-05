import { describe, expect, it } from "vitest";

import { dayDialogProps, weekDialogProps } from "./syllabusView";

const day = { id: "d1", subtopic_title: "Ratios", period_number: 2 };

describe("syllabus dialogs", () => {
  it("opens the week dialog only while a week is edited", () => {
    expect(weekDialogProps({ type: "IDLE" })).toEqual({ isOpen: false, weekId: "", currentTopic: "" });
    expect(weekDialogProps({ type: "WEEK", weekId: "w1", currentTopic: "Fractions" })).toEqual({
      isOpen: true,
      weekId: "w1",
      currentTopic: "Fractions",
    });
  });

  it("opens the day dialog to add or to edit", () => {
    expect(dayDialogProps({ type: "IDLE" })).toEqual({
      isOpen: false,
      mode: "EDIT",
      weekId: undefined,
      day: undefined,
    });
    expect(dayDialogProps({ type: "ADD_DAY", weekId: "w1" })).toEqual({
      isOpen: true,
      mode: "ADD",
      weekId: "w1",
      day: undefined,
    });
    expect(dayDialogProps({ type: "EDIT_DAY", day })).toEqual({ isOpen: true, mode: "EDIT", weekId: undefined, day });
  });
});
