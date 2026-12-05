import type { ReactNode } from "react";

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function SectionLabel({ fixed = false, children }: { children: ReactNode; fixed?: boolean; }) {
  const sizing = fixed ? "shrink-0 " : "";
  return <p className={`${sizing}text-[11px] font-semibold uppercase tracking-[0.18em] text-primary`}>{children}</p>;
}

export function SectionList({ children }: { children: ReactNode }) {
  return <ol className="space-y-5">{children}</ol>;
}

export function SectionItem({ children }: { children: ReactNode }) {
  return <li className="space-y-3 rounded-2xl border border-border bg-card p-5">{children}</li>;
}
