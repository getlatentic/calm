import type { ReactNode } from "react";

export function RowLayout({ children }: { children: ReactNode }) {
  return <li className="space-y-2 border-t border-border pt-3 first:border-t-0 first:pt-0">{children}</li>;
}

export function RowHeader({ children }: { children: ReactNode }) {
  return <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">{children}</header>;
}

export function RowTitle({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div className="flex items-center gap-3">
      <p className="text-sm font-semibold text-foreground">{label}</p>
      {children}
    </div>
  );
}

export function SpecHeading({ children }: { children: ReactNode }) {
  return <p className="font-semibold">{children}</p>;
}

export function SpecList({ items }: { items: readonly string[] }) {
  return (
    <ul className="list-disc pl-5">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

export function SpecNote({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}
