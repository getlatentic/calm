import type { SourceAuditRatingSaveRequest } from "../types";

export type AuditFormValues = {
  source_relevance?: number;
  support_sufficiency?: number;
  faithfulness?: number;
  scope_correctness?: number;
  recommendation: string;
};

export const AUDIT_SCORE_OPTIONS = [
  { value: 0, label: "0 Fail" },
  { value: 1, label: "1 Partial" },
  { value: 2, label: "2 Pass" },
];

const isScore = (value: unknown): value is number => value === 0 || value === 1 || value === 2;

/** True once all four criteria carry a 0, 1 or 2. */
export function isAuditComplete(values: Partial<AuditFormValues>): boolean {
  return (
    isScore(values.source_relevance) &&
    isScore(values.support_sufficiency) &&
    isScore(values.faithfulness) &&
    isScore(values.scope_correctness)
  );
}

export function toAuditSaveRequest(entered: AuditFormValues): SourceAuditRatingSaveRequest {
  const recommendation = entered.recommendation.trim();
  return {
    source_relevance: Number(entered.source_relevance),
    support_sufficiency: Number(entered.support_sufficiency),
    faithfulness: Number(entered.faithfulness),
    scope_correctness: Number(entered.scope_correctness),
    notes: recommendation ? { recommendation } : null,
  };
}

/** The score a field holds, or undefined while nothing is chosen. */
export function chosenScore(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}

export function auditSaveCopy(complete: boolean, hasExisting: boolean) {
  return {
    hint: complete ? "Ready to save." : "Score all four criteria to save.",
    saveLabel: hasExisting ? "Update audit" : "Save audit",
    saveDisabled: !complete,
  };
}
