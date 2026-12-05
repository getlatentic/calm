import { describe, expect, it } from "vitest";

import type { DiagnosticQuestions, ExperimentDetail } from "../lib/experiments";

import { resolveAssessmentPreview } from "./assessmentPreview";

const experiment = { experiment_id: "e1" } as ExperimentDetail;
const diagnostic = { objectives: [] } as unknown as DiagnosticQuestions;
const base = {
  loading: false,
  experiment,
  planVersionId: "p1",
  diagnostic,
  diagnosticFailed: false,
};

describe("resolveAssessmentPreview", () => {
  it("waits while anything loads, before judging the data", () => {
    expect(resolveAssessmentPreview({ ...base, loading: true, experiment: undefined }).kind).toBe("loading");
  });

  it("reports a missing experiment or plan", () => {
    expect(resolveAssessmentPreview({ ...base, experiment: undefined }).kind).toBe("noPlan");
    expect(resolveAssessmentPreview({ ...base, planVersionId: undefined }).kind).toBe("noPlan");
  });

  it("reports a plan with no assessment, whether the fetch failed or came back empty", () => {
    expect(resolveAssessmentPreview({ ...base, diagnosticFailed: true }).kind).toBe("noAssessment");
    expect(resolveAssessmentPreview({ ...base, diagnostic: undefined }).kind).toBe("noAssessment");
  });

  it("carries the diagnostic when ready", () => {
    expect(resolveAssessmentPreview(base)).toEqual({ kind: "ready", diagnostic });
  });
});
