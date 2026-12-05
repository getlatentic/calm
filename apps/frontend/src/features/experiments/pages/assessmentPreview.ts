import type { DiagnosticQuestions, ExperimentDetail } from "../lib/experiments";

export type AssessmentPreviewView =
  | { diagnostic: DiagnosticQuestions; kind: "ready" }
  | { kind: "loading" }
  | { kind: "noAssessment" }
  | { kind: "noPlan" };

type AssessmentPreviewInput = {
  diagnostic: DiagnosticQuestions | undefined;
  diagnosticFailed: boolean;
  experiment: ExperimentDetail | undefined;
  loading: boolean;
  planVersionId: null | string | undefined;
};

/** Which one thing the read-only exit assessment page shows. */
export function resolveAssessmentPreview(input: AssessmentPreviewInput): AssessmentPreviewView {
  if (input.loading) {
    return { kind: "loading" };
  }
  if (!input.experiment || !input.planVersionId) {
    return { kind: "noPlan" };
  }
  if (input.diagnosticFailed || !input.diagnostic) {
    return { kind: "noAssessment" };
  }
  return { kind: "ready", diagnostic: input.diagnostic };
}
