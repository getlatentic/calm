import { CheckIcon } from "lucide-react";

/** What a teacher ends up with: one learner's revision note on the lesson's objective, approved. */
export function ApprovedNotePreview({
  className = "",
}: {
  className?: string;
}) {
  return (
    <figure
      aria-label="A learner's revision note on the lesson's objective, approved by the teacher"
      className={`rounded-2xl border border-(--line) bg-(--surface) p-5 shadow-(--shadow-lift) ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-(--ink-2)">
          Chika&apos;s revision note
        </span>
        <span className="rounded-full border border-(--accent-line) bg-(--accent-soft) px-2.5 py-0.5 text-xs font-medium text-(--accent-deep)">
          On track
        </span>
      </div>
      <p className="mt-3 text-lg font-semibold text-(--ink)">Mixed fractions</p>
      <p className="text-sm text-(--ink-2)">JSS1 Mathematics · Week 4</p>
      <p className="mt-3 rounded-lg border border-(--accent-line) bg-(--accent-soft) px-3 py-2 text-[13px] leading-snug text-(--ink)">
        Convert improper fractions to mixed fractions and vice versa
      </p>
      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-(--growth-soft) px-3 py-1 text-sm font-semibold text-(--growth-ink)">
        <CheckIcon aria-hidden="true" className="size-4" />
        Teacher approved
      </p>
    </figure>
  );
}
