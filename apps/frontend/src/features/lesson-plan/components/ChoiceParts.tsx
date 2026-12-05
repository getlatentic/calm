import type { ReactNode } from "react";

export function ChoiceList({ children }: { children: ReactNode }) {
  return <ul className="space-y-3">{children}</ul>;
}

/** One objective and the select that chooses its curriculum objective. */
export function ChoiceItem({ children }: { children: ReactNode }) {
  return <li className="space-y-1">{children}</li>;
}
