import type { ReactNode } from "react";

import { Elapsed } from "@/features/content-chat/LiveWork";
import { Badge } from "@/shared/components/ui/badge";

/** A bar standing where text will be. */
const Pending = ({ width }: { width: string }) => (
  <div aria-hidden className="h-2.5 animate-pulse bg-muted" style={{ width }} />
);

/** Says the plan is still being written, and for how long. */
export function WritingBadge() {
  return (
    <Badge variant="outline" className="gap-2 text-foreground">
      <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-primary" />
      <Elapsed />
    </Badge>
  );
}

export function WrittenObjectives({ objectives }: { objectives: string[] }) {
  return (
    <ul className="flex flex-col gap-1 text-sm text-foreground">
      {objectives.map((objective) => (
        <li key={objective}>• {objective}</li>
      ))}
    </ul>
  );
}

/** The steps written so far, then bars where the rest will come. */
export function WritingSteps({ children }: { children: ReactNode }) {
  return (
    <ol className="border border-border bg-card">
      {children}
      <li className="flex flex-col gap-2 border-t border-border px-4 py-3 first:border-t-0">
        <Pending width="30%" />
        <Pending width="70%" />
      </li>
    </ol>
  );
}

export function WrittenStep({
  number,
  title,
  minutes,
}: {
  number: number;
  title: string;
  minutes: number | null | undefined;
}) {
  const hasMinutes = Boolean(minutes);
  return (
    <li className="flex items-center gap-3 border-t border-border px-4 py-3 first:border-t-0">
      <span className="text-xs text-muted-foreground/70">{number}</span>
      <span className="flex-1 text-sm font-semibold text-foreground">{title}</span>
      {hasMinutes && <span className="text-xs text-muted-foreground/70">{minutes} min</span>}
    </li>
  );
}
