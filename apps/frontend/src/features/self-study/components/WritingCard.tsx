import type { StudySession } from "@/features/self-study/api/selfStudy";

/**
 * While a lesson's note is written for the first time. It comes all at once when done, and the
 * lesson keeps it, so later visitors open it straight away.
 */
export function WritingCard({ session }: { session: StudySession }) {
  return (
    <section aria-label="Writing the note" className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4" role="status" data-testid="writing-card">
      <p className="text-sm font-medium text-ink">Writing the note for {session.title.toLowerCase()}</p>
      <p className="text-xs text-ink-2">This lesson has no note yet, so it’s being written now. It takes about a minute.</p>
      <div className="h-1.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <div className="h-1.5 w-1/3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
      </div>
    </section>
  );
}
