import type { ReactNode } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { ExperimentSummary } from "../../lib/experiments";

import { type SchemeGroup, statusVariant } from "../storyNavigation";
import { Panel } from "./Panel";
import { MutedText } from "./Text";

/** The stack of everything on the story navigator page. */
export function StoryNavigatorLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

/** Tells the researcher there is nothing to browse yet, and links to creating an experiment. */
export function NoExperiments() {
  return (
    <Panel cardClassName="border-dashed [--card-spacing:--spacing(8)]" className="text-center">
      <h2 className="text-lg font-semibold text-foreground">No experiments yet.</h2>
      <MutedText className="mt-2">
        Create one from an approved baseline, then return to walk its story.
      </MutedText>
      <Link
        className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
        href="/research/experiments/new"
      >
        New experiment →
      </Link>
    </Panel>
  );
}

function ExperimentRow({ experiment }: { experiment: ExperimentSummary }) {
  const lessonName = experiment.lesson_title ?? experiment.experiment_code;
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-foreground">
          {lessonName}
        </p>
        <p className="text-xs text-muted-foreground">{experiment.experiment_code}</p>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={statusVariant(experiment.status)}>{experiment.status}</Badge>
        <Link
          className={buttonVariants({ size: "sm" })}
          href={`/research/experiments/${experiment.experiment_id}/story`}
        >
          Open story →
        </Link>
      </div>
    </li>
  );
}

/** One scheme of work with the experiments that belong to it. */
export function SchemeGroupCard({ group }: { group: SchemeGroup }) {
  return (
    <Panel className="space-y-3">
      <header>
        <h2 className="text-lg font-semibold text-foreground">{group.label}</h2>
        {group.subtitle && <p className="text-xs text-muted-foreground">{group.subtitle}</p>}
      </header>
      <ul className="divide-y divide-border">
        {group.experiments.map((experiment) => (
          <ExperimentRow key={experiment.experiment_id} experiment={experiment} />
        ))}
      </ul>
    </Panel>
  );
}
