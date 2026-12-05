import type { ReactNode } from "react";

export function DiagnosticPage({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-[68rem] p-6 md:p-8">{children}</main>;
}

export function DiagnosticHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  actions: ReactNode;
  kicker: string;
  subtitle?: string;
  title: string;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="space-y-1">
        <p className="text-sm tracking-wide text-primary uppercase">{kicker}</p>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex items-center gap-3">{actions}</div>
    </header>
  );
}

export function FailureNote({ children }: { children: ReactNode }) {
  return <span className="text-sm text-destructive">{children}</span>;
}

export function LoadFailure({ children }: { children: ReactNode }) {
  return <p className="mb-4 text-sm text-destructive">{children}</p>;
}

export function DiagnosticColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">{children}</div>;
}

export function ItemsColumn({ children }: { children: ReactNode }) {
  return <section>{children}</section>;
}

export function ChatColumn({ children }: { children: ReactNode }) {
  return <div className="lg:sticky lg:top-6 lg:self-start">{children}</div>;
}
