import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

const GAP = { 3: "gap-3", 4: "gap-4" } as const;

/** Content set in one outlined box on the card background. */
export function Panel({
  gap = 3,
  as: Tag = "section",
  label,
  className,
  children,
}: {
  as?: "div" | "section";
  children: ReactNode;
  className?: string;
  gap?: keyof typeof GAP;
  label?: string;
}) {
  return (
    <Tag
      aria-label={label}
      className={cn("flex flex-col border border-border bg-card p-4", GAP[gap], className)}
    >
      {children}
    </Tag>
  );
}
