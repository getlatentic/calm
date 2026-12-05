import type { ReactNode } from "react";

export function WritingPanel({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Writing the lesson"
      className="border-line bg-surface grid gap-2.5 rounded-2xl border p-4"
      data-testid="writing-card"
      role="status"
    >
      {children}
    </section>
  );
}

export function WritingTitle({ children }: { children: ReactNode }) {
  return <p className="text-ink text-sm font-medium">{children}</p>;
}

export function WritingBar() {
  return (
    <div aria-hidden className="bg-sunken h-1.5 overflow-hidden rounded-full">
      <div className="h-1.5 w-1/3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
    </div>
  );
}
