import type { ReactNode } from "react";

export function MadeMaterials({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-border border-y border-border">{children}</ul>;
}

/** A material already made from the plan, and where its review stands. */
export function MadeMaterial({ name, standing }: { name: string; standing: string }) {
  return (
    <li className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-foreground">{name}</span>
      <span className="text-xs text-muted-foreground">{standing}</span>
    </li>
  );
}
