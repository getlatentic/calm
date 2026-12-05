type ValidationError = { message?: string; path?: string[] };
type ErrorDetail = string | { errors?: ValidationError[]; message?: string } | undefined;

const validationLine = ({ message, path }: ValidationError): string | undefined =>
  path?.length ? `${message} (${path.join(" › ")})` : message;

/** What an error body's `detail` says: a string, the list of validation errors, or its message. */
function detailMessage(detail: ErrorDetail): string | null {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail?.errors)) return detail.errors.map(validationLine).filter(Boolean).join("; ");
  if (typeof detail?.message === "string") return detail.message;
  return null;
}

function bodyMessage(raw: string): string | null {
  try {
    return detailMessage(JSON.parse(raw)?.detail);
  } catch {
    return null;
  }
}

/** Turns a raw apiFetch error body into a readable message (handles the 422 validation shape). */
export function parseGenerateError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  return bodyMessage(raw) ?? (raw || "Generation failed. Please try again.");
}
