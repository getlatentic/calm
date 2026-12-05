import { describe, expect, it } from "vitest";

import type { Objective, Step } from "../components/editorTypes";

import { changeLine, stepRowsOf, withActivityText, withObjectiveText, withStepChange } from "./manualDraft";

const objectives: Objective[] = [
  { lesson_objective_id: "o1", objective_text: "Add" },
  { lesson_objective_id: "o2", objective_text: "Take away" },
];
const steps: Step[] = [
  {
    step_id: "s1",
    title: "Hook",
    content: "a",
    activities: [
      { who: "teacher", what: "Ask" },
      { who: "student", what: "Answer" },
    ],
  },
  { step_id: "s2", title: "Main", content: "b" },
];

describe("withObjectiveText", () => {
  it("replaces one objective's text and leaves the others", () => {
    const next = withObjectiveText(objectives, 1, "Subtract");
    expect(next.map((o) => o.objective_text)).toEqual(["Add", "Subtract"]);
    expect(next[1].lesson_objective_id).toBe("o2");
    expect(objectives[1].objective_text).toBe("Take away");
  });
});

describe("withStepChange", () => {
  it("changes only the fields given, on one step", () => {
    const next = withStepChange(steps, 0, { title: "Start" });
    expect(next[0]).toMatchObject({ step_id: "s1", title: "Start", content: "a" });
    expect(next[1]).toBe(steps[1]);
  });
});

describe("withActivityText", () => {
  it("replaces what one activity says", () => {
    const next = withActivityText(steps[0].activities, 1, "Reply");
    expect(next.map((a) => a.what)).toEqual(["Ask", "Reply"]);
    expect(next[1].who).toBe("student");
  });

  it("gives no activities for a step with none", () => {
    expect(withActivityText(undefined, 0, "x")).toEqual([]);
  });
});

describe("stepRowsOf", () => {
  it("numbers the steps from one and marks the edited ones", () => {
    const rows = stepRowsOf(steps, new Set(["s2"]));
    expect(rows.map((r) => [r.index, r.number, r.isEdited])).toEqual([
      [0, 1, false],
      [1, 2, true],
    ]);
  });
});

describe("changeLine", () => {
  it("counts changes, in the singular for one", () => {
    expect(changeLine(0)).toBe("No changes");
    expect(changeLine(1)).toBe("1 change");
    expect(changeLine(4)).toBe("4 changes");
  });
});
