import type { ReactNode } from "react";

import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

import { MutedText } from "./Text";

const SPACING = {
  compact: "gap-5 py-6",
  normal: "gap-6 py-6",
  roomy: "gap-6 py-8",
} as const;

const BACK_LINK_SIZE = { xs: "text-xs", sm: "text-sm" } as const;

const BACK_LINK_TONE = {
  primary: "text-primary hover:underline",
  muted: "text-muted-foreground hover:text-foreground",
} as const;

/** The centred column a form-like page sits in. */
export function NarrowPage({
  spacing = "normal",
  children,
}: {
  children: ReactNode;
  spacing?: keyof typeof SPACING;
}) {
  return (
    <main className={cn("mx-auto flex w-full max-w-2xl flex-col", SPACING[spacing])}>
      {children}
    </main>
  );
}

/** A page's title with one line of explanation under it. */
export function PageTitle({
  title,
  subtitle,
  size = "xs",
}: {
  size?: "sm" | "xs";
  subtitle?: ReactNode;
  title: ReactNode;
}) {
  const hasSubtitle = Boolean(subtitle);
  return (
    <header className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      {hasSubtitle && <MutedText size={size}>{subtitle}</MutedText>}
    </header>
  );
}

/** The link above a page's title that goes back to where the person came from. */
export function BackLink({
  href,
  size = "sm",
  tone = "muted",
  children,
}: {
  children: ReactNode;
  href: string;
  size?: "sm" | "xs";
  tone?: "muted" | "primary";
}) {
  const className = cn(BACK_LINK_SIZE[size], BACK_LINK_TONE[tone]);
  return (
    <Link className={className} href={href}>
      {children}
    </Link>
  );
}
