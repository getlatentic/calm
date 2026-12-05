import type { AuthMe } from "@/shared/api/auth";

import { Wordmark } from "@/shared/brand/Wordmark";
import { UserMenu } from "@/shared/components/layouts/UserMenu";
import { Link } from "@/shared/router";

import { activeNavHref, RESEARCH_NAV } from "./researchNav";

const TAB_CLASS = {
  active: "border-b-2 pb-1 transition-colors border-primary font-medium text-foreground",
  inactive: "border-b-2 pb-1 transition-colors border-transparent text-muted-foreground hover:text-foreground",
} as const;

function Tab({ href, label, active }: { active: boolean; href: string; label: string; }) {
  const className = active ? TAB_CLASS.active : TAB_CLASS.inactive;
  return (
    <Link className={className} href={href}>
      {label}
    </Link>
  );
}

function Tabs({
  actor,
  pathname,
  isManager,
  onSignOut,
}: Omit<ResearchHeaderProps, "actor"> & { actor: AuthMe }) {
  const active = activeNavHref(pathname);
  const tabs = (isManager ? RESEARCH_NAV : []).map((item) => ({ ...item, active: item.href === active }));
  return (
    <nav className="flex flex-wrap items-center gap-5 text-sm">
      {tabs.map((item) => (
        <Tab key={item.href} active={item.active} href={item.href} label={item.label} />
      ))}
      <UserMenu actor={actor} onSignOut={onSignOut} />
    </nav>
  );
}

type ResearchHeaderProps = {
  /** The signed-in person; the tabs and menu show only for them. */
  actor: AuthMe | null;
  isManager: boolean;
  onSignOut: () => void;
  pathname: string;
};

/** The research frame's header: the wordmark home, and for a signed-in person the tabs and menu. */
export function ResearchHeader(props: ResearchHeaderProps) {
  const { actor } = props;
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <Link
        className="font-(family-name:--font-display) text-base font-semibold tracking-[-0.01em] text-foreground no-underline hover:opacity-80"
        href="/research"
      >
        <Wordmark size="sm" />
      </Link>
      {actor && <Tabs {...props} actor={actor} />}
    </header>
  );
}
