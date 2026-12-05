import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";
import { Link } from "@/shared/router";

const CARD_TONE = {
  warning: "border border-warning/30 bg-warning/30",
  accent: "border border-primary/40 bg-accent/40",
  plain: "border border-border bg-card",
} as const;

const EYEBROW_TONE = {
  warning: "text-warning",
  primary: "text-primary",
  muted: "text-muted-foreground",
} as const;

const CONTENT_SPACING = {
  tight: "space-y-2",
  roomy: "space-y-3",
} as const;

/** One step the teacher still has to take, as a tinted card with a small heading. */
export function GateCard({
  tone,
  eyebrowTone,
  eyebrow,
  tight,
  children,
}: {
  children: ReactNode;
  eyebrow: string;
  eyebrowTone: keyof typeof EYEBROW_TONE;
  tight?: boolean;
  tone: keyof typeof CARD_TONE;
}) {
  const spacing = tight ? "tight" : "roomy";
  return (
    <Card className={CARD_TONE[tone]}>
      <CardContent className={CONTENT_SPACING[spacing]}>
        <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${EYEBROW_TONE[eyebrowTone]}`}>
          {eyebrow}
        </p>
        {children}
      </CardContent>
    </Card>
  );
}

export function GateText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground">{children}</p>;
}

export function GateActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-4">{children}</div>;
}

export function TextLink({ href, children }: { children: ReactNode; href: string; }) {
  return (
    <Link className="text-sm font-semibold text-primary hover:underline" href={href}>
      {children}
    </Link>
  );
}
