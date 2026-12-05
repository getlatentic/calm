import type { ReactNode } from "react";

import { Link, usePathname } from "@/shared/router";
import { TabBar } from "@/shared/components/ui/TabBar";

import { useEndInvestigation, useInvestigation } from "../hooks/useInvestigations";
import { EndStudyControl } from "./EndStudyControl";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "../lib/assertNever";
import { resolveInvestigationShell, studyTabs } from "../lib/investigationShellView";

function StudyNotFound() {
  return (
    <p className="py-8 text-sm text-muted-foreground">
      Study not found.{" "}
      <Link href="/research" className="text-primary hover:underline">
        Studies
      </Link>
    </p>
  );
}

function StudyLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">{children}</main>;
}

function StudyContent({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-8">{children}</div>;
}

function StudyHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string | null;
  children: ReactNode;
}) {
  return (
    <header className="space-y-1">
      <nav className="text-sm text-muted-foreground">
        <Link href="/research" className="hover:text-foreground">
          Studies
        </Link>{" "}
        ›
      </nav>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        {children}
      </div>
      {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
    </header>
  );
}

/**
 * One study's frame: the breadcrumb, its title, the end-study action while it runs, and its
 * tabs. Each tab is its own page beneath.
 */
export function InvestigationShell({
  investigationId,
  children,
}: {
  investigationId: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const investigationQuery = useInvestigation(investigationId);
  const endStudy = useEndInvestigation(investigationId);
  const view = resolveInvestigationShell(investigationQuery);
  const base = `/research/investigations/${investigationId}`;

  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading" className="py-8" />;
    case "notFound":
      return <StudyNotFound />;
    case "ready":
      return (
        <StudyLayout>
          <StudyHeader
            title={view.investigation.title}
            description={view.description}
          >
            {view.canEnd && (
              <EndStudyControl
                isEnded={false}
                endedBy={view.investigation.ended_by}
                onEnd={() => endStudy.mutate()}
                isEnding={endStudy.isPending}
              />
            )}
          </StudyHeader>
          <TabBar label="Study" tabs={studyTabs(view.tabs, base, pathname)} />
          <StudyContent>{children}</StudyContent>
        </StudyLayout>
      );
    default:
      return assertNever(view);
  }
}
