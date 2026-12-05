import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { Link } from "@/shared/router";

import { Hint } from "./ResponseParts";

export function EntryPageLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">{children}</main>;
}

export function PageIntro({ eyebrow, title, lede }: { eyebrow: string; lede: string; title: string }) {
  return (
    <header className="space-y-1">
      <p className="text-[11px] font-semibold tracking-[0.18em] text-primary uppercase">{eyebrow}</p>
      <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{lede}</p>
    </header>
  );
}

export function Panel({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function SpacedPanel({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

export function SavedBanner({ children }: { children: ReactNode }) {
  return (
    <Card className="border border-primary/40 bg-accent/40">
      <CardContent>
        <p className="text-sm text-primary">{children}</p>
      </CardContent>
    </Card>
  );
}

const ERROR_LINE_CLASS = {
  spaced: "mt-3 text-sm text-destructive",
  plain: "text-sm text-destructive",
};

export function ErrorLine({ children, spaced }: { children: ReactNode; spaced?: boolean }) {
  const className = spaced ? ERROR_LINE_CLASS.spaced : ERROR_LINE_CLASS.plain;
  return <p className={className}>{children}</p>;
}

export function PickerField({ studentLabel, children }: { children: ReactNode; studentLabel: string }) {
  return (
    <div className="space-y-1">
      <Label
        className="text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase"
        htmlFor="on-behalf-student"
      >
        {studentLabel}
      </Label>
      {children}
    </div>
  );
}

export function RosterNote({ children }: { children: ReactNode }) {
  return <Hint>{children}</Hint>;
}

export function AllRecorded({ href }: { href: string }) {
  return (
    <Panel>
      <p className="text-sm text-foreground">All students recorded. </p>
      <Link className="text-sm font-semibold text-primary hover:underline" href={href}>
        ← Back to lesson preparation
      </Link>
    </Panel>
  );
}
