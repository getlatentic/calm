import type { FormEventHandler, ReactNode } from "react";

import { Card, CardContent } from "@/shared/components/ui/card";

export function LoginMain({ children }: { children: ReactNode }) {
  return <main className="min-h-screen flex items-center justify-center p-6 bg-background">{children}</main>;
}

export function LoginIntro({ eyebrow, title, line }: { eyebrow: string; line: string; title: string; }) {
  return (
    <div className="text-center mb-8">
      <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-primary">{eyebrow}</div>
      <h1 className="text-2xl font-bold text-foreground">{title}</h1>
      <p className="text-muted-foreground text-sm mt-2">{line}</p>
    </div>
  );
}

export function LoginForm({ onSubmit, children }: { children: ReactNode; onSubmit: FormEventHandler<HTMLFormElement>; }) {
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
  return <div className="p-3 border border-destructive/10 bg-destructive/10 text-destructive text-sm">{children}</div>;
}

export function LoginCard({ children }: { children: ReactNode }) {
  return (
    <Card className="w-full max-w-md [--card-spacing:--spacing(8)] animate-fade-up">
      <CardContent>{children}</CardContent>
    </Card>
  );
}
