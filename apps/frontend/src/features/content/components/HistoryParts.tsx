import type { ReactNode } from "react";

export function HistoryList({ children }: { children: ReactNode }) {
  return <ul className="mt-2 space-y-2">{children}</ul>;
}

export function HistoryEntry({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <li>
      <span className="font-semibold">{label}</span> {children}
    </li>
  );
}

export function EmptyHistory({ children }: { children: ReactNode }) {
  return <p className="mt-2 text-xs text-muted-foreground">{children}</p>;
}
