import type { ReactNode } from "react";

import { RuledItem } from "@/shared/components/ui/RuledList";

/** One version in the plan's history: its name and facts, and a button when it can be compared. */
export function HistoryLine({
  title,
  facts,
  children,
}: {
  title: string;
  facts: string;
  children: ReactNode;
}) {
  return (
    <RuledItem className="flex items-center gap-4 px-4 py-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-semibold text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{facts}</span>
      </span>
      {children}
    </RuledItem>
  );
}
