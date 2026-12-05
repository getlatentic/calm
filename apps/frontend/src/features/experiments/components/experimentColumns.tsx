import type { ColumnDef } from "@tanstack/react-table";

import { LINK } from "@/shared/components/ui/link-style";
import { Link } from "@/shared/router";

import { type ExperimentSummary, experimentTitle } from "../lib/experiments";

// Where an experiment's ratings came from: synthetic = a rehearsal by proxy raters only; live = scored by
// expert raters; mixed = both, with the expert numbers reported.
const MODE_LABEL: Record<string, string> = {
  synthetic: "Rehearsed",
  live: "Evaluated",
  mixed: "Evaluated, with proxy",
};

const join = (parts: (string | null | undefined)[]) =>
  parts
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" · ") || "—";

/** Where an experiment stands: ended, or its run status and which hypotheses can run. */
export function experimentState(experiment: ExperimentSummary): string {
  if (experiment.lifecycle_status === "ended") return "Ended";
  const ready = [
    experiment.readiness.h1_ready ? "H1 ready" : null,
    experiment.readiness.h2_ready ? "H2 ready" : null,
  ];
  return join([experiment.status ?? "created", ...ready]);
}

function TopicCell({ experiment, href }: { experiment: ExperimentSummary; href: string }) {
  const modeLabel = MODE_LABEL[experiment.evaluation_mode ?? ""];
  return (
    <>
      <Link className={LINK} href={href}>
        {experimentTitle(experiment)}
      </Link>
      <p className="font-mono text-xs font-normal text-muted-foreground">
        {join([experiment.experiment_code, modeLabel])}
      </p>
    </>
  );
}

function WhereCell({ experiment }: { experiment: ExperimentSummary }) {
  const school = experiment.school_name ?? "—";
  return (
    <>
      {school}
      <p className="text-xs">{join([experiment.grade_level, experiment.subject_name, experiment.term])}</p>
    </>
  );
}

/** The experiments table's columns; the topic opens the experiment at ``openHref``. */
export function experimentColumns(openHref: (experiment: ExperimentSummary) => string): ColumnDef<ExperimentSummary>[] {
  return [
    {
      id: "topic",
      header: "Topic",
      meta: { className: "max-w-md", cellClassName: "font-medium whitespace-normal text-foreground" },
      cell: ({ row: { original: experiment } }) => (
        <TopicCell experiment={experiment} href={openHref(experiment)} />
      ),
    },
    {
      id: "where",
      header: "Where",
      meta: { cellClassName: "text-muted-foreground" },
      cell: ({ row: { original: experiment } }) => <WhereCell experiment={experiment} />,
    },
    {
      id: "state",
      header: "State",
      meta: { cellClassName: "text-muted-foreground" },
      cell: ({ row }) => experimentState(row.original),
    },
  ];
}
