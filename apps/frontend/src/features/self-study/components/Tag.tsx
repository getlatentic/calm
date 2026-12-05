import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

export type TagTone = "warning" | "accent";

const TONE: Record<TagTone, { box: string; dot: string }> = {
  warning: { box: "bg-warning-tint text-warning-ink", dot: "bg-warning" },
  accent: { box: "bg-surface text-accent-deep", dot: "bg-accent" },
};

export function Tag({ tone, children }: { tone: TagTone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 justify-self-start rounded-full px-2.5 py-0.5 text-xs font-medium",
        TONE[tone].box,
      )}
    >
      <span className={cn("size-1.5 rounded-full", TONE[tone].dot)} aria-hidden />
      {children}
    </span>
  );
}
