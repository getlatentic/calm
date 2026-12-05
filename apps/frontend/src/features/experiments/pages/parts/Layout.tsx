import type { ReactNode } from "react";

const GAP = {
  3: "space-y-3",
  4: "space-y-4",
  6: "space-y-6",
  8: "space-y-8",
  10: "space-y-10",
} as const;

type Gap = keyof typeof GAP;

/** The body of one tab of an experiment: its blocks stacked with `gap` between them. */
export function TabPage({ gap, children }: { children: ReactNode; gap?: Gap; }) {
  const className = gap ? `${GAP[gap]} py-6` : "py-6";
  return <div className={className}>{children}</div>;
}

/** Blocks stacked with `gap` between them. */
export function Stack({ gap, children }: { children: ReactNode; gap: Gap; }) {
  return <div className={GAP[gap]}>{children}</div>;
}
