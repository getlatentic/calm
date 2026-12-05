import { expect, it, vi } from "vitest";

import { emptyObjectiveDraft } from "../manualDraft";
import { withNewStep, withoutStep, withStepField, workedExampleEditsOf } from "./workedExampleEdits";

const example = {
  problem: "P",
  steps: [
    { label: "Step 1", content: "a" },
    { label: "Step 2", content: "b" },
  ],
  finalAnswer: "F",
};

it("changes one field of one step and leaves the others", () => {
  const next = withStepField(example, 1, "content", "B");
  expect(next.steps).toEqual([
    { label: "Step 1", content: "a" },
    { label: "Step 2", content: "B" },
  ]);
  expect(example.steps[1].content).toBe("b");
});

it("removes the step at the index", () => {
  expect(withoutStep(example, 0).steps).toEqual([{ label: "Step 2", content: "b" }]);
});

it("adds an empty step labelled by its number", () => {
  expect(withNewStep(example).steps[2]).toEqual({ label: "Step 3", content: "" });
});

it("reports the whole objective with its worked example changed", () => {
  const objective = { ...emptyObjectiveDraft(), objectiveText: "keep", workedExample: example };
  const onChange = vi.fn();
  const edits = workedExampleEditsOf(objective, onChange);

  edits.setProblem("Q");
  edits.setFinalAnswer("G");

  expect(onChange).toHaveBeenNthCalledWith(1, {
    ...objective,
    workedExample: { ...example, problem: "Q" },
  });
  expect(onChange).toHaveBeenNthCalledWith(2, {
    ...objective,
    workedExample: { ...example, finalAnswer: "G" },
  });
});
