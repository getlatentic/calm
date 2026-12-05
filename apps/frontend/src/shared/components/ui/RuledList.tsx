import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

const LIST_BOX = {
  filled: "border border-border bg-card",
  plain: "flex flex-col border border-border",
} as const;

const LINK_LAYOUT = {
  stacked: "flex-col gap-0.5",
  inline: "items-center justify-between gap-3",
} as const;

/** A list set in one outlined box; `filled` gives the box the card background. */
export function RuledList({
  filled = false,
  className,
  ...props
}: ComponentProps<"ul"> & { filled?: boolean }) {
  const box = filled ? LIST_BOX.filled : LIST_BOX.plain;
  return (
    <ul
      className={cn(box, className)}
      {...props}
    />
  );
}

/** One item of a RuledList, separated from the one above by a rule. */
export function RuledItem({ className, ...props }: ComponentProps<"li">) {
  return (
    <li
      className={cn("border-t border-border first:border-t-0", className)}
      {...props}
    />
  );
}

/** A RuledItem that is one link: a title, and a hint under it or beside it. */
export function RuledLink({
  href,
  title,
  hint,
  stacked = false,
}: {
  href: string;
  title: string;
  hint: string;
  stacked?: boolean;
}) {
  const layout = stacked ? LINK_LAYOUT.stacked : LINK_LAYOUT.inline;
  return (
    <RuledItem>
      <Link href={href} className={cn("flex px-3 py-2.5 text-sm hover:bg-muted", layout)}>
        <span className="font-semibold text-foreground">{title}</span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </Link>
    </RuledItem>
  );
}
