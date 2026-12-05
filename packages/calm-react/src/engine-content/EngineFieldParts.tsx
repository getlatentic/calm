import type { ReactNode } from "react";

export function ItemList({ children }: { children: ReactNode }) {
  return <ol className="space-y-3">{children}</ol>;
}

export function ItemCard({ children }: { children: ReactNode }) {
  return <li className="space-y-2 rounded-xl border border-border p-3">{children}</li>;
}

export function KindLabel({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</p>;
}

export function GroupBox({ children }: { children: ReactNode }) {
  return <div className="space-y-2 border-l-2 border-border pl-3">{children}</div>;
}

export function BulletList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pl-5 text-sm text-foreground">{children}</ul>;
}

export function YesNo({ children }: { children: ReactNode }) {
  return <p className="text-sm text-foreground">{children}</p>;
}

export function FieldBox({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      {children}
    </div>
  );
}
