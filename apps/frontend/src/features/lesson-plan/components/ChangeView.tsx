import type { ReactNode } from "react";

import { Stack } from "@/shared/components/ui/Layout";
import { Overline } from "@/shared/components/ui/Overline";

import type { FieldChange } from "../lib/planDiff";

function Words({
  side,
  tone,
  children,
}: {
  children: ReactNode;
  side: "After" | "Before";
  tone: "added" | "removed";
}) {
  const removed = tone === "removed";
  const boxClass = removed ? "bg-destructive/10 px-3 py-2" : "bg-success/10 px-3 py-2";
  const strike = removed ? " line-through" : "";
  return (
    <div className={boxClass}>
      <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{side}</p>
      <p className={`whitespace-pre-wrap text-sm text-foreground${strike}`}>{children}</p>
    </div>
  );
}

/** One field that changed: its name, the words before and the words after. */
export function ChangeView({ change }: { change: FieldChange }) {
  return (
    <Stack gap={1.5}>
      <Overline level="p">{change.label}</Overline>
      {change.before && (
        <Words side="Before" tone="removed">
          {change.before}
        </Words>
      )}
      {change.after && (
        <Words side="After" tone="added">
          {change.after}
        </Words>
      )}
    </Stack>
  );
}
