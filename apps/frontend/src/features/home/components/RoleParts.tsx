import type { ReactNode } from "react";

import { Link } from "@/shared/router";

export type LandingCard = {
  body: string;
  href: string;
  label: string;
};

export function RoleMain({ children }: { children: ReactNode }) {
  return <main className="flex w-full flex-col gap-8 py-8">{children}</main>;
}

export function RoleHeader({ eyebrow, title, lede }: { eyebrow: string; lede: string; title: string; }) {
  return (
    <header className="space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</div>
      <h1 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{lede}</p>
    </header>
  );
}

export function CardList({ children }: { children: ReactNode }) {
  return <ul className="grid gap-3 md:grid-cols-2">{children}</ul>;
}

export function CardItem({ card }: { card: LandingCard }) {
  return (
    <li>
      <Link className="block h-full border border-border bg-card p-5 transition hover:border-primary" href={card.href}>
        <p className="text-base font-semibold text-foreground">{card.label}</p>
        <p className="mt-1 text-sm text-muted-foreground">{card.body}</p>
      </Link>
    </li>
  );
}

export function LoadingMain({ children }: { children: ReactNode }) {
  return <main className="py-10">{children}</main>;
}
