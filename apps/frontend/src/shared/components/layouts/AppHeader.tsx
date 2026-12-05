import type { ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { assertNever } from "@/shared/lib/assertNever";
import { Link, usePathname } from "@/shared/router";

import { type AppHeaderLink, appHeaderView } from "./appHeaderView";

function HeaderBar({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-6 py-3">
        {children}
      </div>
    </header>
  );
}

function BrandLink() {
  return (
    <div className="flex items-center gap-4">
      <Link
        className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-foreground no-underline"
        href="/"
      >
        <Wordmark size="sm" />
      </Link>
    </div>
  );
}

function NavLink({ link }: { link: AppHeaderLink }) {
  const tone = link.active
    ? "border-primary font-medium text-foreground"
    : "border-transparent text-muted-foreground hover:text-foreground";
  return (
    <Link className={`border-b-2 pb-1 transition-colors ${tone}`} href={link.href}>
      {link.title}
    </Link>
  );
}

function PrimaryNav({ links }: { links: readonly AppHeaderLink[] }) {
  return (
    <nav aria-label="Primary" className="flex flex-wrap items-center gap-6 text-sm">
      {links.map((link) => (
        <NavLink key={link.href} link={link} />
      ))}
    </nav>
  );
}

/** App-wide top bar: brand and nav, on the pages that do not carry their own header. */
export function AppHeader() {
  const view = appHeaderView(usePathname());
  switch (view.kind) {
    case "hidden":
      return null;
    case "shown":
      return (
        <HeaderBar>
          <BrandLink />
          <PrimaryNav links={view.links} />
        </HeaderBar>
      );
    default:
      return assertNever(view);
  }
}
