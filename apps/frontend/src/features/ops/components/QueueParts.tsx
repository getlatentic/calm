import type { ReactNode } from "react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";

const DOT = { ok: "bg-success", warn: "bg-primary", danger: "bg-destructive" } as const;

export function SummaryLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4">{children}</div>;
}

export function StateCards({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-4 md:grid-cols-5">{children}</div>;
}

export function StateCard({ state, count }: { count: number; state: string; }) {
  return (
    <Card size="sm">
      <CardHeader className="gap-1">
        <CardDescription className="capitalize">{state}</CardDescription>
        <CardTitle className="font-serif text-3xl">{count}</CardTitle>
      </CardHeader>
    </Card>
  );
}

export function VerdictTitle({ tone, children }: { children: ReactNode; tone: keyof typeof DOT; }) {
  return (
    <CardTitle className="flex items-center gap-2">
      <span aria-hidden="true" className={`size-2 rounded-full ${DOT[tone]}`} />
      {children}
    </CardTitle>
  );
}

export function StoppedNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}
