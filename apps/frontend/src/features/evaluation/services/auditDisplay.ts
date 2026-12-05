import type { SourceAuditItemDetail, SourceAuditQueueItem } from "../types";

const NO_VALUE = "—";

export function objectiveText(detail: SourceAuditItemDetail): string {
  return detail.objective_text ?? detail.lesson_objective_id ?? NO_VALUE;
}

export function figureAlt(caption: string | null | undefined): string {
  return caption ?? "Cited textbook figure";
}

export function citedSourceSuffix(detail: SourceAuditItemDetail): string {
  return detail.source_record_id ? `(${detail.source_record_id})` : "";
}

export function sourceExcerptText(detail: SourceAuditItemDetail): string {
  return detail.source_excerpt ?? "Source snippet unavailable — consult the textbook.";
}

export function queueItemObjective(item: SourceAuditQueueItem): string {
  return item.objective_text ?? "Objective —";
}

export function queueItemSourceRef(item: SourceAuditQueueItem): string {
  return item.source_ref ?? NO_VALUE;
}

export function generatedExcerptText(detail: SourceAuditItemDetail): string {
  return detail.generated_excerpt ?? "";
}
