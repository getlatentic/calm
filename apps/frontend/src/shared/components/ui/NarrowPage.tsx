import type { ReactNode } from "react";

import { Link } from "@/shared/router";
import { cn } from "@/shared/lib/utils";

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
  spacing?: keyof typeof SPACING;
  children: ReactNode;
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
  title: ReactNode;
  subtitle?: ReactNode;
  size?: "xs" | "sm";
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
  href: string;
  size?: "xs" | "sm";
  tone?: "muted" | "primary";
  children: ReactNode;
}) {
  const className = cn(BACK_LINK_SIZE[size], BACK_LINK_TONE[tone]);
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
