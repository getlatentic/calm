import type { ReactNode } from "react";

import { assertNever } from "@/shared/lib/assertNever";

/** The one status vocabulary. Colour carries meaning only for the two dots. */
export type StatusKind =
  | "complete"
  | "inProgress"
  | "locked"
  | "needsYou"
  | "notStarted"
  | "rejected"
  | "waiting"
  | "withdrawn";

const NAMES: Record<StatusKind, string> = {
  needsYou: "Needs you",
  complete: "Complete",
  inProgress: "In progress",
  waiting: "Waiting on students",
  notStarted: "Not started",
  locked: "Locked",
  rejected: "Rejected or failed",
  withdrawn: "Withdrawn",
};

const MARK_COLOUR: Record<StatusKind, string> = {
  needsYou: "text-warning",
  complete: "text-foreground",
  inProgress: "text-muted-foreground",
  waiting: "text-muted-foreground",
  notStarted: "text-muted-foreground",
  locked: "text-muted-foreground/70",
  rejected: "text-destructive",
  withdrawn: "text-muted-foreground/70",
};

function Glyph({ kind }: { kind: StatusKind }) {
  switch (kind) {
    case "complete":
      return <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.5" />;
    case "inProgress":
      return (
        <>
          <circle cx="8" cy="8" fill="none" r="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 3a5 5 0 0 1 0 10z" fill="currentColor" />
        </>
      );
    case "locked":
      return (
        <>
          <rect fill="none" height="6" stroke="currentColor" strokeWidth="1.5" width="9" x="3.5" y="7" />
          <path d="M5.5 7V5.5a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    case "needsYou":
    case "rejected":
    case "withdrawn":
      return <circle cx="8" cy="8" fill="currentColor" r="4" />;
    case "notStarted":
      return <circle cx="8" cy="8" fill="none" r="4.5" stroke="currentColor" strokeWidth="1.5" />;
    case "waiting":
      return (
        <>
          <circle cx="8" cy="8" fill="none" r="5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 5v3l2 1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        </>
      );
    default:
      return assertNever(kind);
  }
}

function Mark({ kind, label }: { kind: StatusKind; label?: string }) {
  return (
    <svg
      className={`shrink-0 ${MARK_COLOUR[kind]}`}
      height="16"
      viewBox="0 0 16 16"
      width="16"
      {...(label === undefined ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      <Glyph kind={kind} />
    </svg>
  );
}

/** A status mark on its own, where the column or heading already names the state. */
export function StatusMark({ kind, label }: { kind: StatusKind; label?: string }) {
  const name = label ?? NAMES[kind];
  return <Mark kind={kind} label={name} />;
}

/** Mark and word together, for list rows. The word names the state, so the mark is decorative. */
export function Status({ kind, children }: { children: ReactNode; kind: StatusKind; }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
      <Mark kind={kind} />
      {children}
    </span>
  );
}
