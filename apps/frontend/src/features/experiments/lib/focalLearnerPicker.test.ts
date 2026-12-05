import { describe, expect, it } from "vitest";

import type { ExperimentFocalLearnerOption } from "./experiments";

import { candidateView, toggleLearnerId } from "./focalLearnerPicker";

const candidate = (over: Partial<ExperimentFocalLearnerOption>) =>
  ({
    learner_id: "l1",
    learner_name: "A",
    has_evidence: true,
    latest_diagnostic_id: "d1",
    ...over,
  }) as ExperimentFocalLearnerOption;

describe("toggleLearnerId", () => {
  it("adds an absent id and removes a present one", () => {
    expect(toggleLearnerId(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleLearnerId(["a", "b"], "a")).toEqual(["b"]);
  });
});

describe("candidateView", () => {
  it("styles a ticked candidate with evidence", () => {
    const view = candidateView(candidate({}), ["l1"]);
    expect(view.checked).toBe(true);
    expect(view.disabled).toBe(false);
    expect(view.className).toBe("rounded-3xl border p-4 transition border-primary bg-accent/40");
    expect(view.evidenceLabel).toBe("Evidence: d1");
  });

  it("disables a candidate without evidence", () => {
    const view = candidateView(candidate({ has_evidence: false }), []);
    expect(view.checked).toBe(false);
    expect(view.disabled).toBe(true);
    expect(view.className).toBe("rounded-3xl border p-4 transition border-border bg-card");
    expect(view.evidenceLabel).toBe("No learner evidence yet");
  });
});
