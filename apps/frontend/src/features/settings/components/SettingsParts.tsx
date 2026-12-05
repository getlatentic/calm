import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

export function SettingsPageLayout({ children }: { children: ReactNode }) {
  return <div className="flex w-full flex-col gap-6">{children}</div>;
}

export function SettingsBody({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-8 lg:flex-row lg:gap-12">{children}</div>;
}

export function SettingsNav({ children }: { children: ReactNode }) {
  return (
    <nav aria-label="Settings" className="flex gap-1 overflow-x-auto lg:w-48 lg:shrink-0 lg:flex-col">
      {children}
    </nav>
  );
}

export function NavGroup({ heading, children }: { children: ReactNode; heading?: string; }) {
  return (
    <div className="flex gap-1 lg:flex-col">
      {heading && <p className="hidden px-3 pt-4 pb-1 text-xs font-medium text-muted-foreground lg:block">{heading}</p>}
      {children}
    </div>
  );
}

export function NavLink({ href, open, children }: { children: ReactNode; href: string; open: boolean; }) {
  const current = open ? "page" : undefined;
  const state = open ? "bg-muted hover:bg-muted" : "hover:bg-transparent hover:underline";
  return (
    <Link
      aria-current={current}
      className={cn(
        buttonVariants({ variant: "ghost" }),
        "justify-start",
        state,
      )}
      href={href}
    >
      {children}
    </Link>
  );
}

export function PageColumn({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-1 lg:max-w-2xl">{children}</div>;
}

export function FactList({ facts }: { facts: [string, string][] }) {
  return (
    <dl className="grid grid-cols-[max-content_1fr] gap-x-8 gap-y-4 text-sm">
      {facts.map(([term, value]) => (
        <div key={term} className="contents">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function MaterialList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-3">{children}</ul>;
}

export function MaterialCard({ children }: { children: ReactNode }) {
  return <li className="flex items-center justify-between gap-4 rounded-lg border p-4">{children}</li>;
}

export function MaterialText({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-0.5">{children}</div>;
}

export function MaterialName({ htmlFor, children }: { children: ReactNode; htmlFor: string; }) {
  return (
    <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>
      {children}
    </label>
  );
}

export function MaterialNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>;
}
