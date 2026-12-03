/**
 * While a lesson is written for the first time. It comes all at once when done, and is kept, so
 * later visitors open it straight away.
 */
export function WritingCard() {
  return (
    <section aria-label="Writing the lesson" className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4" role="status" data-testid="writing-card">
      <p className="text-sm font-medium text-ink">Writing this lesson</p>
      <p className="text-xs text-ink-2">It isn’t written yet, so it’s being written now. It takes about a minute.</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <div className="h-1.5 w-1/3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
      </div>
    </section>
  );
}
