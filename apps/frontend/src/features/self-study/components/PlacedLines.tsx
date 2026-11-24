import type { StudySession } from "@/features/self-study/api/selfStudy";
import { bandCopy } from "@/features/self-study/services/bands";

import { AgentSaid } from "./ChatLines";

/** The quick check's result in one plain sentence. No score badge, no praise. */
export function PlacedLines({ session }: { session: StudySession }) {
  const copy = bandCopy(session.overall_band);
  if (!copy || session.questions_total === null) return null;
  return (
    <AgentSaid>
      You got {session.questions_correct} of {session.questions_total}. I'll pitch it as {copy.label.toLowerCase()}: {copy.plan}
    </AgentSaid>
  );
}

/** How far the note has got while it is written. */
export function WritingCard({ session }: { session: StudySession }) {
  const total = session.sections_total ?? 0;
  const done = session.steps.length;
  return (
    <section aria-label="Writing your note" className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4" role="status">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-ink">Writing your note</span>
        <span className="text-xs text-ink-2">{total ? `${done} of ${total} sections` : "Starting…"}</span>
      </div>
      <div className="h-1.5 rounded-full bg-sunken">
        <div className="h-1.5 rounded-full bg-accent transition-[width] duration-500" style={{ width: `${total ? Math.round((done / total) * 100) : 6}%` }} />
      </div>
    </section>
  );
}
