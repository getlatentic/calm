import type { ReactNode } from "react";

import { Link } from "@/shared/router";
import { cn } from "@/shared/lib/utils";

const ROW =
  "flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-4 py-3 first:border-t-0";

/** One line of a lesson's home. */
export function HomeRowItem({ children }: { children: ReactNode }) {
  return <li className={ROW}>{children}</li>;
}

/** A line that is itself a link to the thing it names. */
export function HomeRowLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className={cn(ROW, "hover:bg-muted")}>
        {children}
      </Link>
    </li>
  );
}

/** What the line is, with one line of detail under it. A locked line is quieter. */
export function HomeRowText({
  title,
  detail,
  muted = false,
}: {
  title: string;
  detail?: string;
  muted?: boolean;
}) {
  const tone = muted ? "text-muted-foreground/70" : "font-semibold text-foreground";
  return (
    <span className="flex min-w-40 flex-1 flex-col">
      <span className={`text-sm ${tone}`}>{title}</span>
      {detail && <span className="text-xs text-muted-foreground">{detail}</span>}
    </span>
  );
}

/** The buttons and links at the end of a line. */
export function HomeRowActions({ children }: { children: ReactNode }) {
  return <span className="ml-auto flex shrink-0 items-center gap-3">{children}</span>;
}

/** The quiet second way to do what the line's button does. */
export function AlternativeLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={href}
      className="whitespace-nowrap text-xs text-muted-foreground underline hover:text-foreground"
    >
      {children}
    </Link>
  );
}
