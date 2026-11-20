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
      className={`rounded-2xl border border-border bg-card p-5 shadow-(--shadow-lift) ${className}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-muted-foreground">
          Chika&apos;s revision note
        </span>
        <span className="rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-medium text-primary">
          On track
        </span>
      </div>
      <p className="mt-3 text-lg font-semibold text-foreground">Mixed fractions</p>
      <p className="text-sm text-muted-foreground">JSS1 Mathematics · Week 4</p>
      <p className="mt-3 rounded-lg border border-primary/25 bg-accent px-3 py-2 text-[13px] leading-snug text-foreground">
        Convert improper fractions to mixed fractions and vice versa
      </p>
      <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-semibold text-success">
        <CheckIcon aria-hidden="true" className="size-4" />
        Teacher approved
      </p>
    </figure>
  );
}
