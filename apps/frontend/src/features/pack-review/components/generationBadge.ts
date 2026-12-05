import { isGenerationInFlight } from "../hooks/useGenerationStatuses";
import type { StudentPackGenerationStatusRow } from "../types";

export type GenerationBadge =
  | { kind: "none" }
  | { kind: "generating" }
  | { kind: "failed"; category: string | null };

export function resolveGenerationBadge(status: StudentPackGenerationStatusRow | undefined): GenerationBadge {
  if (!status) return { kind: "none" };
  if (isGenerationInFlight(status.status)) return { kind: "generating" };
  if (status.status === "failed") return { kind: "failed", category: status.error_category || null };
  return { kind: "none" };
}
