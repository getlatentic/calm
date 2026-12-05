import type { ReactNode } from "react";

/** Two figures side by side on wide screens, stacked on narrow ones. */
export function ChartPair({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 xl:grid-cols-2">{children}</div>;
}
