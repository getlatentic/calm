import type { ReactNode } from "react";

export function StepBox({ children }: { children: ReactNode }) {
  return <div className="space-y-3 border border-input p-3">{children}</div>;
}

/** The teacher's activities and the students', side by side on a wide screen. */
export function WhoDoes({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 sm:grid-cols-2">{children}</div>;
}
