import type { ReactNode } from "react";

import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { TabBar } from "@/shared/components/ui/TabBar";
import { Link, usePathname } from "@/shared/router";

import { useEndInvestigation, useInvestigation } from "../hooks/useInvestigations";
import { assertNever } from "../lib/assertNever";
import { resolveInvestigationShell, studyTabs } from "../lib/investigationShellView";
import { EndStudyControl } from "./EndStudyControl";

function StudyNotFound() {
  return (
    <p className="py-8 text-sm text-muted-foreground">
      Study not found.{" "}
      <Link className="text-primary hover:underline" href="/research">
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
  children: ReactNode;
  description?: null | string;
  title: string;
}) {
  return (
    <header className="space-y-1">
      <nav className="text-sm text-muted-foreground">
        <Link className="hover:text-foreground" href="/research">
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
  children: ReactNode;
  investigationId: string;
}) {
  const pathname = usePathname();
  const investigationQuery = useInvestigation(investigationId);
  const endStudy = useEndInvestigation(investigationId);
  const view = resolveInvestigationShell(investigationQuery);
  const base = `/research/investigations/${investigationId}`;

  switch (view.kind) {
    case "loading":
      return <ContentSkeleton className="py-8" label="Loading" />;
    case "notFound":
      return <StudyNotFound />;
    case "ready":
      return (
        <StudyLayout>
          <StudyHeader
            description={view.description}
            title={view.investigation.title}
          >
            {view.canEnd && (
              <EndStudyControl
                endedBy={view.investigation.ended_by}
                isEnded={false}
                isEnding={endStudy.isPending}
                onEnd={() => endStudy.mutate()}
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
