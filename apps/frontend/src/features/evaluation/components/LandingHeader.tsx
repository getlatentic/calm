import type { ReactNode } from "react";

export function LandingHeader({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 flex-col gap-4">{children}</div>;
}
