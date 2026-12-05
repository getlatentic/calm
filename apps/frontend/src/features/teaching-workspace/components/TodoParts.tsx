import type { ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

export function TodoLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-4xl p-6 md:p-8">{children}</main>;
}

export function TodoHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle: string;
  action: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

export function EmptyNotice({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function LoadError({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-sm text-destructive">{children}</p>;
}

export function Summary({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-sm text-muted-foreground">{children}</p>;
}

export function AllCaughtUp() {
  return (
    <Card className="border-dashed [--card-spacing:--spacing(8)]">
      <CardContent className="text-center">
        <h3 className="font-semibold text-foreground">All caught up 🎉</h3>
        <p className="mt-1 text-sm text-muted-foreground">Every lesson in this class has a plan.</p>
      </CardContent>
    </Card>
  );
}

export function LessonList({ children }: { children: ReactNode }) {
  return <ul className="space-y-2">{children}</ul>;
}

export function LessonCard({
  title,
  badge,
  when,
  action,
}: {
  title: string;
  badge: ReactNode;
  when: string;
  action: ReactNode;
}) {
  return (
    <li>
      <Card className="[--card-spacing:--spacing(4)]">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">{title}</span>
              {badge}
            </div>
            <p className="text-xs text-muted-foreground">{when}</p>
          </div>
          {action}
        </CardContent>
      </Card>
    </li>
  );
}
