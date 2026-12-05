import { describe, expect, it } from "vitest";

import { activityRowsOf, minutesFromInput } from "./stepActivities";

describe("activityRowsOf", () => {
  const activities = [
    { who: "teacher", what: "a" },
    { who: "student", what: "b" },
    { who: "teacher", what: "c" },
  ] as const;

  it("keeps each activity's place in the whole list", () => {
    const rows = activityRowsOf([...activities], "teacher", "Teacher does");
    expect(rows.map((row) => row.index)).toEqual([0, 2]);
    expect(rows.map((row) => row.label)).toEqual(["Teacher does, 1", "Teacher does, 3"]);
  });

  it("is empty when the party does nothing", () => {
    expect(activityRowsOf([activities[0]], "student", "Students do")).toEqual([]);
  });
});

describe("minutesFromInput", () => {
  it("reads a number, or null when empty", () => {
    expect(minutesFromInput("15")).toBe(15);
    expect(minutesFromInput("")).toBeNull();
  });
});
