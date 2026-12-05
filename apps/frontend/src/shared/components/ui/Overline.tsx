import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";

type Level = "h2" | "h3" | "h4" | "p" | "span";

/** A small uppercase heading above a block of content. */
export function Overline({
  level = "h2",
  children,
}: {
  children: ReactNode;
  level?: Level;
}) {
  const Heading = level;
  return (
    <Heading className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
      {children}
    </Heading>
  );
}

/** A section with an Overline heading; the section is named by `label` when it is not its heading. */
export function OverlineSection({
  title,
  level = "h2",
  label,
  className,
  children,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
  level?: Level;
  title: ReactNode;
}) {
  return (
    <section aria-label={label} className={cn("flex flex-col gap-2", className)}>
      <Overline level={level}>{title}</Overline>
      {children}
    </section>
  );
}
