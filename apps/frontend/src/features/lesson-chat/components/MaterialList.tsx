import type { ReactNode } from "react";

/** Everything the materials pane shows when no material is open. */
export function MaterialsLayout({ children }: { children: ReactNode }) {
  return <div>{children}</div>;
}

export function MaterialList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-3">{children}</ul>;
}
