import type { ReactNode } from "react";

import { Link } from "@/shared/router";

export function PageMain({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">{children}</main>;
}

export function PageHeading({ children }: { children: ReactNode }) {
  return <header className="space-y-1">{children}</header>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{children}</p>;
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-semibold text-foreground">{children}</h1>;
}

export function MutedText({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}

export function LeadText({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground">{children}</p>;
}

export function ErrorAlert({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}

export function BackLink({ href, children }: { children: ReactNode; href: string; }) {
  return (
    <Link className="text-sm text-primary hover:underline" href={href}>
      {children}
    </Link>
  );
}

export function ActionBar({ children }: { children: ReactNode }) {
  return <div className="flex items-center justify-between gap-3">{children}</div>;
}

export function NoticeText({ children }: { children: ReactNode }) {
  return <p className="mx-auto max-w-3xl px-6 py-8 text-sm text-muted-foreground">{children}</p>;
}
