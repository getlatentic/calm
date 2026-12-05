import type { ReactNode } from "react";

import { buttonVariants } from "@/shared/components/ui/button";
import { TabBar } from "@/shared/components/ui/TabBar";
import { Link, usePathname } from "@/shared/router";

import { useEndExperiment } from "../hooks/useExperimentResults";
import { useExperiment } from "../hooks/useExperiments";
import { experimentShellModel } from "../lib/experimentShellModel";
import { EndStudyControl } from "./EndStudyControl";
import { RehearsedBadge, SandboxBadge } from "./ExperimentBadges";
import { ExperimentBreadcrumb } from "./ExperimentBreadcrumb";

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
  children: ReactNode;
  experimentId: string;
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
            experimentCode={shell.experimentCode}
            investigationCode={experiment?.investigation_code}
            investigationId={experiment?.investigation_id}
            trailingLabel={shell.trailingLabel}
            workspaceLabel={shell.workspaceLabel}
          />
          <LessonTitle title={shell.lessonTitle} />
        </ShellTitle>
        <ShellActions>
          {shell.isSandbox && <SandboxBadge />}
          {shell.rehearsed && <RehearsedBadge />}
          {shell.showRunLink && (
            <Link className={buttonVariants({ size: "sm" })} href={shell.runHref}>
              {shell.runLabel}
            </Link>
          )}
          {shell.showEndStudyControl && (
            <EndStudyControl
              endedBy={experiment?.ended_by}
              isEnded={shell.isEnded}
              isEnding={endStudy.isPending}
              onEnd={() => endStudy.mutate()}
            />
          )}
        </ShellActions>
      </ShellHeader>

      <TabBar label="Experiment workspace" tabs={shell.tabs} />

      <ShellContent>{children}</ShellContent>
    </ShellLayout>
  );
}
