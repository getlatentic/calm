import type { ReactNode } from "react";

/** A page's heading: a title, one short line, an action. */
export function PageHeader({ title, lede, action }: { action?: ReactNode; lede?: string; title: string; }) {
  const hasLede = Boolean(lede);
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {hasLede && <p className="text-sm text-muted-foreground">{lede}</p>}
      </div>
      {action}
    </header>
  );
}
