import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

const PANEL_SPACING: Record<4 | 5, string> = { 4: "space-y-4", 5: "space-y-5" };

export function SetupPanel({
  eyebrow,
  title,
  spacing,
  children,
}: {
  children: ReactNode;
  eyebrow: string;
  spacing: 4 | 5;
  title: string;
}) {
  return (
    <Card>
      <CardContent className={PANEL_SPACING[spacing]}>
        <header>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">{eyebrow}</p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">{title}</h2>
        </header>
        {children}
      </CardContent>
    </Card>
  );
}

export function SetupStep({
  title,
  note,
  divided,
  children,
}: {
  children: ReactNode;
  divided?: boolean;
  note: string;
  title: string;
}) {
  return (
    <section className={cn("space-y-2", divided && "border-b border-border pb-5")}>
      <h3 className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{title}</h3>
      <p className="text-xs text-muted-foreground">{note}</p>
      {children}
    </section>
  );
}

export function SetupList({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <section className="space-y-3">
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function RecordCard({ title, lines }: { lines: string[]; title: string; }) {
  return (
    <Card size="sm">
      <CardContent className="text-muted-foreground">
        <p className="font-semibold text-foreground">{title}</p>
        {lines.map((line) => (
          <p key={line} className="mt-1">
            {line}
          </p>
        ))}
      </CardContent>
    </Card>
  );
}

export function SetupPageLayout({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-6 py-8">{children}</main>;
}

export function PlainPage({ children }: { children: ReactNode }) {
  return <main className="w-full py-8">{children}</main>;
}

export function SetupPageHeader({
  eyebrow,
  title,
  actions,
}: {
  actions: ReactNode;
  eyebrow: string;
  title: string;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-3">
        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</div>
        <div>
          <h1 className="text-4xl font-semibold tracking-tight text-foreground">{title}</h1>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">{actions}</div>
    </header>
  );
}

export function OutlineLink({ href, children }: { children: ReactNode; href: string; }) {
  return (
    <Link
      className="rounded-none border border-border px-4 py-2 text-sm font-semibold text-foreground hover:border-primary"
      href={href}
    >
      {children}
    </Link>
  );
}

const BACK_LINK_CLASS = {
  spaced: "mt-4 inline-flex text-sm font-semibold text-primary hover:underline",
  plain: "inline-flex text-sm font-semibold text-primary hover:underline",
};

export function BackLink({ href, children, spaced }: { children: ReactNode; href: string; spaced?: boolean }) {
  const className = spaced ? BACK_LINK_CLASS.spaced : BACK_LINK_CLASS.plain;
  return (
    <Link className={className} href={href}>
      {children}
    </Link>
  );
}

export function ClassPicker({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

export function NarrowPage({ children }: { children: ReactNode }) {
  return <main className="flex w-full max-w-xl flex-col gap-6">{children}</main>;
}

export function SchoolNotFound() {
  return (
    <Card>
      <CardContent>
        <h1 className="text-2xl font-semibold text-foreground">School not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">The selected school could not be loaded.</p>
        <BackLink spaced href="/admin/schools">
          Back to school directory
        </BackLink>
      </CardContent>
    </Card>
  );
}
