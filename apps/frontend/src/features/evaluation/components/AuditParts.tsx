import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

import { Eyebrow } from "./Eyebrow";

const LAYOUT = {
  roomy: "gap-6 py-8 sm:py-10",
  compact: "gap-5 py-6 sm:py-8",
} as const;

const CARD_GAP = { none: undefined, small: "space-y-2", medium: "space-y-3", large: "space-y-4" } as const;

export function AuditLayout({
  spacing,
  children,
}: {
  children: ReactNode;
  spacing: keyof typeof LAYOUT;
}) {
  return (
    <main className={`mx-auto flex w-full max-w-5xl flex-col px-4 sm:px-6 ${LAYOUT[spacing]}`}>
      {children}
    </main>
  );
}

export function AuditHeader({
  kicker,
  title,
  children,
}: {
  children: ReactNode;
  kicker: string;
  title: string;
}) {
  return (
    <header className="max-w-3xl space-y-3">
      <Eyebrow size="small" tone="primary">
        {kicker}
      </Eyebrow>
      <h1 className="text-4xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="text-base leading-relaxed text-muted-foreground">{children}</p>
    </header>
  );
}

export function AuditCard({
  gap,
  children,
}: {
  children: ReactNode;
  gap: keyof typeof CARD_GAP;
}) {
  return (
    <Card>
      <CardContent className={CARD_GAP[gap]}>{children}</CardContent>
    </Card>
  );
}

export function CardStack({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

export function GroupStack({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}

export function SideBySide({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 lg:grid-cols-2">{children}</div>;
}

export function BackBar({ children }: { children: ReactNode }) {
  return <nav className="flex items-center justify-between">{children}</nav>;
}

export function BackLink({ href, children }: { children: ReactNode; href: string; }) {
  return (
    <Link className="text-sm font-semibold text-primary hover:underline" href={href}>
      {children}
    </Link>
  );
}
