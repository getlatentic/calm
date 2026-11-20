import type { ReactNode } from "react";

/** A page's heading: a title, one short line, an action. */
export function PageHeader({ title, lede, action }: { title: string; lede?: string; action?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-(--ink)">{title}</h1>
        {lede ? <p className="text-sm text-(--ink-2)">{lede}</p> : null}
      </div>
      {action}
    </header>
  );
}
