/**
 * What a teacher ends up with: one learner's revision note, on the lesson's objective, approved.
 * A schematic: the lines stand for the note's text, which the page does not invent.
 */
export function ApprovedNotePreview() {
  return (
    <figure
      aria-label="A learner's revision note on the lesson's objective, approved by the teacher"
      className="rounded-xl border border-(--line) bg-(--surface) p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-(--ink-2)">Learner&apos;s revision note</span>
        <span className="rounded-full border border-(--accent)/25 bg-(--accent-soft) px-2.5 py-1 text-xs font-medium text-(--accent-deep)">
          On track
        </span>
      </div>
      <p className="mt-4 text-xl font-medium text-(--ink)">Mixed fractions</p>
      <p className="text-sm text-(--ink-2)">JSS1 Mathematics · Week 4</p>
      <p className="mt-4 rounded-sm border border-(--accent)/30 bg-(--accent-soft) px-3 py-2 font-mono text-[12px] leading-snug text-(--accent-deep)">
        Convert improper fractions to mixed fractions and vice versa
      </p>
      <div aria-hidden="true" className="mt-5 space-y-2.5">
        {["w-full", "w-11/12", "w-4/5", "w-full", "w-2/3"].map((width, index) => (
          <span key={index} className={`block h-2.5 rounded-full bg-(--sunken) ${width}`} />
        ))}
      </div>
      <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-(--growth-soft) px-3 py-1.5 text-sm font-semibold text-(--growth-ink)">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        Approved by the teacher
      </p>
    </figure>
  );
}
