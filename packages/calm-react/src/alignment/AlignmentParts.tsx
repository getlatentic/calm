import type { ReactNode } from "react";

// The thread through each chip reaches half the gap past the card's padding on each side, so
// neighbouring segments meet in the gap. The first starts at its chip; the last ends there.
const SEGMENT = [
  "left-0 -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] -right-[calc(1rem+10px)]",
  "-left-[calc(1rem+10px)] right-0",
];

function Tick() {
  return (
    <svg aria-hidden="true" className="shrink-0" height="14" viewBox="0 0 16 16" width="14">
      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export function StageList({ children }: { children: ReactNode }) {
  return <ol className="grid gap-4 md:grid-cols-4 md:gap-5">{children}</ol>;
}

export function StageCard({ children }: { children: ReactNode }) {
  return <li className="relative flex flex-col gap-3 rounded-lg border border-border bg-card p-4">{children}</li>;
}

/** The short line joining a card to the one below it, shown when the cards stack. */
export function StackedLink() {
  return <span aria-hidden="true" className="absolute -bottom-4 left-1/2 h-4 w-px bg-primary md:hidden" />;
}

export function StageKind({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold text-muted-foreground">{children}</span>;
}

export function StageItem({ children }: { children: ReactNode }) {
  return <span className="text-[15px] leading-snug text-foreground md:min-h-[2lh]">{children}</span>;
}

/** The objective as a chip, with the thread running through it to its neighbours. */
export function ObjectiveChip({ position, children }: { children: ReactNode; position: number; }) {
  const delay = `${position * 160}ms`;
  return (
    <span className="relative">
      <span
        aria-hidden="true"
        className={`calm-thread-segment absolute top-1/2 hidden h-px bg-primary md:block ${SEGMENT[position]}`}
        style={{ animationDelay: delay }}
      />
      <span className="relative block rounded-sm border border-primary/30 bg-accent px-2.5 py-1.5 font-mono text-[11.5px] leading-snug text-primary">
        {children}
      </span>
    </span>
  );
}

export function ApprovedMark() {
  return (
    <span className="mt-auto flex items-center gap-1.5 text-xs font-medium text-success">
      <Tick />
      Approved
    </span>
  );
}
