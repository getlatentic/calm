import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

const GAP = {
  1: "gap-1",
  1.5: "gap-1.5",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  5: "gap-5",
  6: "gap-6",
} as const;

type Gap = keyof typeof GAP;

const ALIGN = {
  center: "items-center",
  start: "items-start",
  baseline: "items-baseline",
  stretch: "",
} as const;

/** Children one under another, a fixed gap apart. */
export function Stack({
  gap = 2,
  as: Tag = "div",
  label,
  className,
  children,
}: {
  gap?: Gap;
  as?: "div" | "section" | "label";
  /** Names the section for a screen reader; not for `as="div"`. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag aria-label={label} className={cn("flex flex-col", GAP[gap], className)}>
      {children}
    </Tag>
  );
}

/** Children side by side, a fixed gap apart. */
export function Row({
  gap,
  between = false,
  wrap = false,
  align = "center",
  className,
  children,
}: {
  gap?: Gap;
  between?: boolean;
  wrap?: boolean;
  align?: "center" | "start" | "baseline" | "stretch";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex",
        ALIGN[align],
        between && "justify-between",
        wrap && "flex-wrap",
        gap && GAP[gap],
        className,
      )}
    >
      {children}
    </div>
  );
}
