import type { ReactNode } from "react";

export function NoteHeader({ children }: { children: ReactNode }) {
  return <header className="border-b border-border pb-2">{children}</header>;
}

export function NoteSummary({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function NoteSectionLayout({ children }: { children: ReactNode }) {
  return <section className="space-y-3">{children}</section>;
}

export function NoteLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">{children}</p>;
}
