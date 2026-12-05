type ValidationError = { message?: string; path?: string[] };
type ErrorDetail = string | undefined | { errors?: ValidationError[]; message?: string };

const validationLine = ({ message, path }: ValidationError): string | undefined =>
  path?.length ? `${message} (${path.join(" › ")})` : message;

/** What an error body's `detail` says: a string, the list of validation errors, or its message. */
function detailMessage(detail: ErrorDetail): null | string {
  if (typeof detail === "string") {
    return detail;
  }
  if (Array.isArray(detail?.errors)) {
    return detail.errors.map(validationLine).filter(Boolean).join("; ");
  }
  if (typeof detail?.message === "string") {
    return detail.message;
  }
  return null;
}

function bodyMessage(raw: string): null | string {
  try {
    const body: unknown = JSON.parse(raw);
    if (typeof body !== "object" || body === null || !("detail" in body)) {
      return null;
    }
    return detailMessage(body.detail as ErrorDetail);
  } catch {
    return null;
  }
}

function rawMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === "string" ? error : "";
}

/** Turns a raw apiFetch error body into a readable message (handles the 422 validation shape). */
export function parseGenerateError(error: unknown): string {
  const raw = rawMessage(error);
  return bodyMessage(raw) ?? (raw || "Generation failed. Please try again.");
}
