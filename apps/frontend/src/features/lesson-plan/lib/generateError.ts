import { apiErrorDetail, rawErrorText } from "@/shared/api/errorDetail";

/** Turns a raw apiFetch error body into a readable message (handles the 422 validation shape). */
export function parseGenerateError(error: unknown): string {
  const raw = rawErrorText(error);
  return apiErrorDetail(raw) ?? (raw || "Generation failed. Please try again.");
}
