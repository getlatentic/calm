import type { ReactNode } from "react";

export function CompareLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-8">{children}</div>;
}

export function LabelRow({ onSurface, children }: { children: ReactNode; onSurface: boolean; }) {
  const backing = onSurface ? "bg-card" : "bg-background";
  return (
    <div className={`sticky top-0 z-10 hidden grid-cols-2 gap-8 border-b border-border py-2 md:grid ${backing}`}>
      {children}
    </div>
  );
}

export function CompareRow({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <section className="space-y-3">
      <h3 className="font-semibold text-foreground">{title}</h3>
      <div className="grid gap-6 md:grid-cols-2 md:gap-8">{children}</div>
    </section>
  );
}

export function CellLayout({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-3">{children}</div>;
}

export function NarrowLabel({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground md:hidden">{children}</p>;
}

export function ColumnLabel({ text, badge }: { badge?: string; text: string; }) {
  const hasBadge = Boolean(badge);
  return (
    <p className="text-sm font-medium text-foreground">
      {text}
      {hasBadge && <span className="ml-2 font-normal text-muted-foreground">{badge}</span>}
    </p>
  );
}
