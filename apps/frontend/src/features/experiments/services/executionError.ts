/**
 * Turn a raw backend execution error into a short, user-facing summary.
 *
 * The `error_message` stored on a failed execution is `str(exc)` from the
 * worker — for a DB error that's the full SQLAlchemy message including the
 * SQL statement and every bound parameter. That's useful for debugging but
 * must never be the primary thing a researcher reads. The UI shows this
 * summary up front and keeps the raw text behind a "Technical details"
 * disclosure.
 */
export function summarizeExecutionError(raw: string | null | undefined): string {
  if (!raw || !raw.trim()) return "Generation failed.";
  const lower = raw.toLowerCase();
  if (
    lower.includes("foreignkeyviolation") ||
    lower.includes("integrityerror") ||
    lower.includes("constraint")
  ) {
    return "Couldn't save the generated packs — a database constraint was violated. This is usually transient; try running the test again.";
  }
  if (lower.includes("inputs_missing")) {
    return "Missing required inputs — the lesson plan or its approved version wasn't available.";
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "The generation service timed out. Try running the test again.";
  }
  if (lower.includes("rate limit") || lower.includes("ratelimit") || lower.includes("429")) {
    return "The generation service was rate-limited. Wait a moment, then try again.";
  }
  if (lower.includes("validation")) {
    return "A generated pack failed validation.";
  }
  return "Generation failed. See technical details below.";
}

/** Short id form (`EXE-xxxxxxxx…xxxx`) with the full id available via a tooltip. */
export function shortExecutionId(id: string): string {
  if (id.length <= 18) return id;
  return `${id.slice(0, 10)}…${id.slice(-6)}`;
}
