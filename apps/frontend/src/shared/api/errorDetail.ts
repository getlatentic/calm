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

/** The text of what was thrown: an Error's message, or the string itself. */
export function rawErrorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return typeof error === "string" ? error : "";
}

/** What the API said when it refused a request (its `detail`), or null when it said nothing readable. */
export function apiErrorDetail(error: unknown): null | string {
  return bodyMessage(rawErrorText(error));
}
