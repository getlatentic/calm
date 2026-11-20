import type { ReactNode } from "react";

/**
 * A page whose subject is one list: its heading and filters, then the table taking the rest of
 * the screen and scrolling within, then the pager at the foot of the screen.
 */
export function ListPage({ header, toolbar, children }: { header: ReactNode; toolbar?: ReactNode; children: ReactNode }) {
  return (
    <main className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {header}
      {toolbar ? <div className="flex shrink-0 flex-wrap items-center gap-3">{toolbar}</div> : null}
      {children}
    </main>
  );
}
