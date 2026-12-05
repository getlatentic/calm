import type { ReactNode } from "react";

export function EmptyTest({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function ObjectivePage({ children }: { children: ReactNode }) {
  return (
    <div className="relative max-h-[70dvh] overflow-y-auto overscroll-contain rounded-2xl border border-border bg-white px-4 md:max-h-none md:min-h-0 md:flex-1">
      {children}
    </div>
  );
}

export function ObjectiveHeading({ children }: { children: ReactNode }) {
  return (
    <p className="sticky top-0 z-10 -mx-4 border-b border-border bg-white px-4 py-3 text-xs font-semibold text-primary">
      {children}
    </p>
  );
}

export function ItemDivider({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border">{children}</div>;
}

export function PagedItem({ children }: { children: ReactNode }) {
  return <div className="py-4">{children}</div>;
}

export function ItemList({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}

export function ItemCard({ children }: { children: ReactNode }) {
  return <article className="rounded-2xl border border-border bg-white p-4">{children}</article>;
}

export function ItemHeader({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">{children}</div>;
}

export function ItemTitle({ children }: { children: ReactNode }) {
  return <span className="text-xs font-semibold text-muted-foreground">{children}</span>;
}

export function ItemStem({ children }: { children: ReactNode }) {
  return <div className="mt-2 font-medium text-foreground">{children}</div>;
}

export function OptionList({ children }: { children: ReactNode }) {
  return <ul className="mt-3 space-y-1">{children}</ul>;
}

export function OptionRow({ correct, children }: { children: ReactNode; correct: boolean }) {
  const tone = correct ? "bg-success/10 text-success" : "text-foreground";
  return <li className={`flex flex-wrap items-center gap-2 rounded-lg px-2 py-1 text-sm ${tone}`}>{children}</li>;
}

export function OptionKey({ children }: { children: ReactNode }) {
  return <span className="font-semibold">{children}</span>;
}

export function MisconceptionNote({ children }: { children: ReactNode }) {
  return <span className="text-xs text-muted-foreground">{children}</span>;
}
