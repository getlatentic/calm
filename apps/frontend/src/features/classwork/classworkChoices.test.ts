import { expect, it } from "vitest";

import type { ManualClassworkObjective } from "./api/manualClasswork";

import { knowledgeComponentOptions, objectiveOptions, selectValue, toDraft } from "./classworkChoices";

it("shows an empty draft as not chosen and reads it back as empty", () => {
  expect(selectValue("")).toBe("none");
  expect(selectValue("easy")).toBe("easy");
  expect(toDraft("none")).toBe("");
  expect(toDraft("easy")).toBe("easy");
});

it("offers each objective by its text, else its id, after the not-chosen choice", () => {
  const objectives = [
    { lesson_objective_id: "O-1", objective_text: "Add" },
    { lesson_objective_id: "O-2", objective_text: "" },
  ] as ManualClassworkObjective[];
  expect(objectiveOptions(objectives).map((o) => o.label)).toEqual(["— tag to a lesson objective —", "Add", "O-2"]);
});

it("offers each knowledge component by its code and description", () => {
  expect(knowledgeComponentOptions([{ id: "K-1", kc_code: "KC1", description: "Fractions" }])).toEqual([
    { value: "none", label: "— none —" },
    { value: "K-1", label: "KC1 — Fractions" },
  ]);
});
