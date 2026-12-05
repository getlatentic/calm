import { describe, expect, it } from "vitest";

import { readyEntryView } from "./readyEntryView";

const ada = { student_id: "s1", full_name: "Ada" };
const bayo = { student_id: "s2", full_name: "Bayo" };
const base = {
  context: undefined,
  learners: [ada, bayo],
  available: [ada, bayo],
  selected: undefined,
  selectedStudentId: "",
  saveError: null,
};

describe("readyEntryView", () => {
  it("shows no form and no note while nobody is picked and some are left", () => {
    const view = readyEntryView(base);
    expect(view.formStudent).toBeUndefined();
    expect(view.allRecorded).toBe(false);
    expect(view.pickedValue).toBe("none");
    expect(view.items).toEqual([]);
  });

  it("opens the form for the picked student", () => {
    const view = readyEntryView({ ...base, selected: ada, selectedStudentId: "s1" });
    expect(view.formStudent).toBe(ada);
    expect(view.pickedValue).toBe("s1");
  });

  it("says everyone is recorded when none are left", () => {
    const view = readyEntryView({ ...base, available: [] });
    expect(view.allRecorded).toBe(true);
    expect(view.roster).toBe(
      "0 of 2 students left to record. No classwork items entered yet — you can still record per-objective scores.",
    );
  });

  it("falls back to a generic save error", () => {
    expect(readyEntryView(base).saveError).toBe("Could not save — please try again.");
    expect(readyEntryView({ ...base, saveError: new Error("boom") }).saveError).toBe("boom");
  });
});
