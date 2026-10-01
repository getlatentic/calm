/** Turns a raw apiFetch error body into a readable message (handles the 422 validation shape). */
export function parseGenerateError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  try {
    const parsed = JSON.parse(raw);
    const detail = parsed?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail?.errors)) {
      return detail.errors
        .map((e: { message?: string; path?: string[] }) =>
          e.path?.length ? `${e.message} (${e.path.join(" › ")})` : e.message
        )
        .filter(Boolean)
        .join("; ");
    }
    if (typeof detail?.message === "string") return detail.message;
  } catch {
    /* not JSON — fall through to the raw text */
  }
  return raw || "Generation failed. Please try again.";
}

type GeneratorStatusProps = {
  state: "idle" | "loading" | "error";
  errorMessage?: string;
  onRetry?: () => void;
  /** What the agent has done so far, shown while it drafts. */
  progress?: { id: number; text: string }[];
};

/**
 * The output-area status panel for the lesson-plan generator: a clear "generating…"
 * state while the model runs, a readable error panel (with the validation reason) on
 * failure, and the idle placeholder otherwise. Replaces the silent empty area so the
 * teacher always knows whether generation is running, done, or failed.
 */
export function GeneratorStatus({
  state,
  errorMessage,
  onRetry,
  progress = [],
}: GeneratorStatusProps) {
  if (state === "loading") {
    return (
      <section className="rounded-2xl border border-(--accent-soft) bg-(--accent-soft)/60">
        <div className="flex min-h-[24rem] flex-col items-center justify-center px-8 py-12 text-center">
          <span className="mb-4 h-10 w-10 animate-spin rounded-none border-[3px] border-(--accent-soft) border-t-orange-500" />
          <h3 className="mb-1 font-medium text-(--ink)">Generating lesson plan…</h3>
          <p className="max-w-md text-sm text-(--ink-2)">
            The agent is drafting the plan from the curriculum and the textbook, and checking
            it. This can take a few minutes.
          </p>
          {progress.length > 0 ? (
            <ul
              aria-label="What the agent is doing"
              className="mt-6 w-full max-w-lg space-y-1 text-left text-xs text-(--ink-2)"
            >
              {progress.map((line) => (
                <li key={line.id} className="truncate">
                  {line.text}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="rounded-2xl border border-(--danger-tint) bg-(--danger-tint)">
        <div className="flex min-h-[16rem] flex-col items-center justify-center px-8 py-10 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-(--danger-tint) text-xl text-(--danger)">
            !
          </div>
          <h3 className="mb-1 font-semibold text-(--danger-ink)">Generation failed</h3>
          <p className="mb-4 max-w-lg text-sm text-(--danger-ink)">{errorMessage}</p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-lg border border-(--danger-tint) bg-white px-4 py-1.5 text-sm font-medium text-(--danger-ink) hover:bg-(--danger-tint)"
            >
              Try again
            </button>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-border border-dashed bg-(--surface)">
      <div className="flex min-h-[24rem] flex-col items-center justify-center px-8 py-12 text-center text-muted-foreground">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-(--line) bg-(--sunken) text-(--faint)">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
          </svg>
        </div>
        <h3 className="mb-1 font-medium text-(--ink)">Lesson Preview</h3>
        <p className="max-w-md text-sm">
          Generated content will appear here after you select a topic and click generate.
        </p>
      </div>
    </section>
  );
}
