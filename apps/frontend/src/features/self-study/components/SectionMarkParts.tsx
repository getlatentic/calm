import type { ReactNode } from "react";

import { CheckIcon } from "lucide-react";

export function MarkedSection({ children }: { children: ReactNode }) {
  return <div className="grid gap-2">{children}</div>;
}

export function ChosenSection({ children }: { children: ReactNode }) {
  return (
    <div
      className="bg-accent-soft grid gap-3 rounded-[1.25rem] p-2.5 ring-1 ring-accent/60"
      data-testid="strategy-in-note"
    >
      {children}
    </div>
  );
}

export function DoneMark() {
  return (
    <p className="text-success-ink flex items-center gap-1.5 px-1 text-[13px] font-medium">
      <CheckIcon aria-hidden className="size-4" />
      Done
    </p>
  );
}
