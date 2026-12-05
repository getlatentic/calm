import type { FormEventHandler, ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

export function LoginMain({ children }: { children: ReactNode }) {
  return <main className="flex min-h-screen items-center justify-center bg-background p-6">{children}</main>;
}

export function LoginIntro({ eyebrow, title, line }: { eyebrow: string; line: string; title: string }) {
  return (
    <div className="mb-8 text-center">
      <div className="mb-4 text-xs font-semibold tracking-wider text-primary uppercase">{eyebrow}</div>
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{line}</p>
    </div>
  );
}

export function LoginForm({
  onSubmit,
  children,
}: {
  children: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  return (
    <form className="space-y-6" onSubmit={onSubmit}>
      {children}
    </form>
  );
}

export function LoginField({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

export function LoginError({ children }: { children: ReactNode }) {
  return <div className="border border-destructive/10 bg-destructive/10 p-3 text-sm text-destructive">{children}</div>;
}

export function LoginCard({ children }: { children: ReactNode }) {
  return (
    <Card className="animate-fade-up w-full max-w-md [--card-spacing:--spacing(8)]">
      <CardContent>{children}</CardContent>
    </Card>
  );
}
