import type { DiagnosticQuestions, ExperimentDetail } from "../lib/experiments";

export type AssessmentPreviewView =
  | { kind: "loading" }
  | { kind: "noPlan" }
  | { kind: "noAssessment" }
  | { kind: "ready"; diagnostic: DiagnosticQuestions };

type AssessmentPreviewInput = {
  loading: boolean;
  experiment: ExperimentDetail | undefined;
  planVersionId: string | null | undefined;
  diagnostic: DiagnosticQuestions | undefined;
  diagnosticFailed: boolean;
};

/** Which one thing the read-only exit assessment page shows. */
export function resolveAssessmentPreview(input: AssessmentPreviewInput): AssessmentPreviewView {
  if (input.loading) return { kind: "loading" };
  if (!input.experiment || !input.planVersionId) return { kind: "noPlan" };
  if (input.diagnosticFailed || !input.diagnostic) return { kind: "noAssessment" };
  return { kind: "ready", diagnostic: input.diagnostic };
}
