import type { ReactNode } from "react";
import { Link, usePathname } from "@/shared/router";

import { buttonVariants } from "@/shared/components/ui/button";
import { TabBar } from "@/shared/components/ui/TabBar";

import { EndStudyControl } from "./EndStudyControl";
import { ExperimentBreadcrumb } from "./ExperimentBreadcrumb";
import { RehearsedBadge, SandboxBadge } from "./ExperimentBadges";
import { useExperiment } from "../hooks/useExperiments";
import { useEndExperiment } from "../hooks/useExperimentResults";
import { experimentShellModel } from "../lib/experimentShellModel";

function ShellLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}

function ShellHeader({ children }: { children: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-3">{children}</header>;
}

function ShellTitle({ children }: { children: ReactNode }) {
  return <div className="min-w-0 flex-1 space-y-1">{children}</div>;
}

function ShellActions({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center gap-2">{children}</div>;
}

function LessonTitle({ title }: { title: string }) {
  return (
    <h1 className="truncate text-2xl font-semibold tracking-tight text-foreground" title={title}>
      {title}
    </h1>
  );
}

function ShellContent({ children }: { children: ReactNode }) {
  return <div className="min-w-0">{children}</div>;
}

/**
 * Persistent shell for one experiment: a header (breadcrumb + lesson title +
 * Rehearsed chip + lifecycle-aware primary action + guarded End-Study), and a
 * tab bar ordered by lifecycle (setup, execute, evaluate, report), with a gap
 * where the stage changes. An ended experiment has no Test or Live tab.
 */
export function ExperimentShell({
  experimentId,
  children,
}: {
  experimentId: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const experimentQuery = useExperiment(experimentId);
  const endStudy = useEndExperiment(experimentId);

  const experiment = experimentQuery.data;
  const shell = experimentShellModel(experiment, experimentId, pathname);

  return (
    <ShellLayout>
      <ShellHeader>
        <ShellTitle>
          <ExperimentBreadcrumb
            workspaceLabel={shell.workspaceLabel}
            investigationId={experiment?.investigation_id}
            investigationCode={experiment?.investigation_code}
            experimentCode={shell.experimentCode}
            trailingLabel={shell.trailingLabel}
          />
          <LessonTitle title={shell.lessonTitle} />
        </ShellTitle>
        <ShellActions>
          {shell.isSandbox && <SandboxBadge />}
          {shell.rehearsed && <RehearsedBadge />}
          {shell.showRunLink && (
            <Link href={shell.runHref} className={buttonVariants({ size: "sm" })}>
              {shell.runLabel}
            </Link>
          )}
          {shell.showEndStudyControl && (
            <EndStudyControl
              isEnded={shell.isEnded}
              endedBy={experiment?.ended_by}
              onEnd={() => endStudy.mutate()}
              isEnding={endStudy.isPending}
            />
          )}
        </ShellActions>
      </ShellHeader>

      <TabBar label="Experiment workspace" tabs={shell.tabs} />

      <ShellContent>{children}</ShellContent>
    </ShellLayout>
  );
}
