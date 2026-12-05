import type { ReactNode } from "react";

import { CheckIcon } from "lucide-react";

function NoteFigure({ className, children }: { children: ReactNode; className: string }) {
  return (
    <figure
      aria-label="A learner's revision note on the lesson's objective, approved by the teacher"
      className={`rounded-2xl border border-border bg-card p-5 shadow-(--shadow-lift) ${className}`}
    >
      {children}
    </figure>
  );
}

function NoteHeader({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}

function NoteOwner({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold text-muted-foreground">{children}</span>;
}

function StatusBadge({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-primary/25 bg-accent px-2.5 py-0.5 text-xs font-medium text-primary">
      {children}
    </span>
  );
}

function NoteTitle({ children }: { children: ReactNode }) {
  return <p className="mt-3 text-lg font-semibold text-foreground">{children}</p>;
}

function NoteSubject({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

function NoteObjective({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-lg border border-primary/25 bg-accent px-3 py-2 text-[13px] leading-snug text-foreground">
      {children}
    </p>
  );
}

function ApprovedMark() {
  return (
    <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1 text-sm font-semibold text-success">
      <CheckIcon aria-hidden="true" className="size-4" />
      Teacher approved
    </p>
  );
}

/** What a teacher ends up with: one learner's revision note on the lesson's objective, approved. */
export function ApprovedNotePreview({ className = "" }: { className?: string }) {
  return (
    <NoteFigure className={className}>
      <NoteHeader>
        <NoteOwner>Chika&apos;s revision note</NoteOwner>
        <StatusBadge>On track</StatusBadge>
      </NoteHeader>
      <NoteTitle>Mixed fractions</NoteTitle>
      <NoteSubject>JSS1 Mathematics · Week 4</NoteSubject>
      <NoteObjective>Convert improper fractions to mixed fractions and vice versa</NoteObjective>
      <ApprovedMark />
    </NoteFigure>
  );
}
