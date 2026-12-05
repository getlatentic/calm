import type { StudentPackGenerationStatusRow } from "../types";

import { isGenerationInFlight } from "../hooks/useGenerationStatuses";

export type GenerationBadge = { category: null | string; kind: "failed" } | { kind: "generating" } | { kind: "none" };

export function resolveGenerationBadge(status: StudentPackGenerationStatusRow | undefined): GenerationBadge {
  if (!status) {
    return { kind: "none" };
  }
  if (isGenerationInFlight(status.status)) {
    return { kind: "generating" };
  }
  if (status.status === "failed") {
    return { kind: "failed", category: status.error_category?.length ? status.error_category : null };
  }
  return { kind: "none" };
}
