import type { ReactNode } from "react";

export function MissingPackLayout({ children }: { children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-warning/10 bg-warning/60 p-4">
      {children}
    </section>
  );
}

export function MissingPackHeader({
  title,
  actions,
  children,
}: {
  actions: ReactNode;
  children: ReactNode;
  title: string;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="text-[11px] text-muted-foreground">{children}</p>
      </div>
      <div className="flex items-center gap-2">{actions}</div>
    </header>
  );
}

export function StudentList({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-amber-200/70 rounded-xl border border-warning/70 bg-card">
      {children}
    </ul>
  );
}

export function StudentRow({ name, status, action }: { action: ReactNode; name: string; status: ReactNode; }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2">
      <span className="flex items-center gap-2 text-sm text-foreground">
        {name}
        {status}
      </span>
      {action}
    </li>
  );
}
