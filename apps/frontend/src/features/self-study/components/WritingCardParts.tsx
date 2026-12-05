import type { ReactNode } from "react";

export function WritingPanel({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Writing the lesson" className="grid gap-2.5 rounded-2xl border border-line bg-surface p-4" data-testid="writing-card" role="status">
      {children}
    </section>
  );
}

export function WritingTitle({ children }: { children: ReactNode }) {
  return <p className="text-sm font-medium text-ink">{children}</p>;
}

export function WritingBar() {
  return (
    <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-sunken">
      <div className="h-1.5 w-1/3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
    </div>
  );
}
