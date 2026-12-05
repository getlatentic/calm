import type { ReactNode } from "react";

const GAP = {
  1: "space-y-1",
  2: "space-y-2",
  3: "space-y-3",
  4: "space-y-4",
} as const;

export function Stack({ gap, children }: { gap: keyof typeof GAP; children: ReactNode }) {
  return <div className={GAP[gap]}>{children}</div>;
}
