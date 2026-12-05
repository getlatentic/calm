import type { ReactNode } from "react";

import { PanelLeftIcon } from "lucide-react";

import { TRY_HOME } from "@/features/self-study/paths";
import { Wordmark } from "@/shared/brand/Wordmark";
import { cn } from "@/shared/lib/utils";
import { Link } from "@/shared/router";

export function ShellLayout({ children }: { children: ReactNode }) {
  return <div className="flex h-svh bg-bg">{children}</div>;
}

export function Sidebar({ open, children }: { children: ReactNode; open: boolean; }) {
  return (
    <aside className={cn("hidden w-[14.5rem] shrink-0 flex-col gap-1 overflow-y-auto bg-sunken px-4 py-5", open && "lg:flex")} data-testid="self-study-sidebar">
      {children}
    </aside>
  );
}

export function SidebarLogo() {
  return (
    <Link aria-label="CALM self-study home" className="mb-5 px-2.5" href={TRY_HOME}>
      <Wordmark size="sm" />
    </Link>
  );
}

export function SidebarHeading({ spaced, children }: { children: ReactNode; spaced?: boolean; }) {
  return <p className={cn("px-2.5 text-xs font-semibold text-ink-2", spaced && "mt-4")}>{children}</p>;
}

export function SidebarLink({ href, current, truncated, children }: { children: ReactNode; current: boolean; href: string; truncated?: boolean; }) {
  return (
    <Link className={cn("rounded-lg px-2.5 py-1.5 text-sm", truncated && "truncate text-ink", current && "bg-surface font-medium")} href={href}>
      {children}
    </Link>
  );
}

export function SidebarFootnote({ children }: { children: ReactNode }) {
  return <p className="mt-auto px-2.5 text-xs text-ink-2">{children}</p>;
}

export function MainColumn({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-1 flex-col">{children}</div>;
}

export function TopBar({ children }: { children: ReactNode }) {
  return <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4 text-sm sm:px-6">{children}</header>;
}

export function SidebarToggle({ open, onToggle }: { onToggle: () => void; open: boolean; }) {
  const label = open ? "Hide sidebar" : "Show sidebar";
  return (
    <button
      aria-expanded={open}
      aria-label={label}
      className="hidden size-7 place-items-center rounded-md text-ink-2 hover:bg-sunken hover:text-ink focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none lg:grid"
      type="button"
      onClick={onToggle}
    >
      <PanelLeftIcon className="size-4" />
    </button>
  );
}

export function HomeCrumb({ hasTitle }: { hasTitle: boolean }) {
  const colour = hasTitle ? "text-ink-2 hover:text-ink" : "font-medium text-ink";
  return (
    <Link className={cn("shrink-0 whitespace-nowrap", colour)} href={TRY_HOME}>
      Self-study
    </Link>
  );
}

export function TitleCrumb({ children }: { children: ReactNode }) {
  return (
    <>
      <span aria-hidden className="text-faint">
        ›
      </span>
      <span className="truncate font-medium text-ink">{children}</span>
    </>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>;
}
