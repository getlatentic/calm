import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

const EYEBROW_SIZE = { small: "text-[11px]", normal: "text-xs" } as const;
const EYEBROW_TONE = { primary: "text-primary", muted: "text-muted-foreground" } as const;

/** The small uppercase label above a title. */
export function Eyebrow({
  children,
  tone = "primary",
  size = "small",
}: {
  children: ReactNode;
  size?: keyof typeof EYEBROW_SIZE;
  tone?: keyof typeof EYEBROW_TONE;
}) {
  return (
    <p
      className={`${EYEBROW_SIZE[size]} font-semibold uppercase tracking-[0.18em] ${EYEBROW_TONE[tone]}`}
    >
      {children}
    </p>
  );
}

/** A paragraph of secondary text. */
export function MutedText({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-sm text-muted-foreground", className)}>{children}</p>;
}

/** The heading of a notice that stands in for a page. */
export function NoticeTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-xl font-semibold text-foreground">{children}</h1>;
}

/** A line telling the reader something went wrong. */
export function ErrorText({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("text-sm text-destructive", className)}>{children}</p>;
}

/** A bold link that underlines on hover. */
export function TextLink({
  href,
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}) {
  return (
    <Link className={cn("text-sm font-semibold text-primary hover:underline", className)} href={href}>
      {children}
    </Link>
  );
}

/** A small link back to the page the reader came from. */
export function BackLink({
  href,
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  href: string;
}) {
  return (
    <Link className={cn("text-sm text-primary hover:underline", className)} href={href}>
      {children}
    </Link>
  );
}
