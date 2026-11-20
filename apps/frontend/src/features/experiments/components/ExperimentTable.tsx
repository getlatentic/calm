import { Link } from "@/shared/router";

import { LINK } from "@/shared/components/ui/link-style";

import { ExperimentSummary, experimentTitle } from "../lib/experiments";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

type ExperimentTableProps = {
  experiments: ExperimentSummary[];
  openHref?: (experiment: ExperimentSummary) => string;
};

// Provenance of an experiment's ratings: synthetic = dry-run proxy only (not really
// evaluated); live = scored by expert raters; mixed = both (expert numbers reported).
const MODE_LABEL: Record<string, string> = {
  synthetic: "Rehearsed",
  live: "Evaluated",
  mixed: "Evaluated, with proxy",
};

const join = (parts: (string | null | undefined)[]) =>
  parts.map((p) => p?.trim()).filter(Boolean).join(" · ") || "—";

/** Where an experiment stands: ended, or its run status and which hypotheses can run. */
function stateOf(experiment: ExperimentSummary): string {
  if (experiment.lifecycle_status === "ended") return "Ended";
  const ready = [
    experiment.readiness.h1_ready ? "H1 ready" : null,
    experiment.readiness.h2_ready ? "H2 ready" : null,
  ];
  return join([experiment.status ?? "created", ...ready]);
}

/** Every experiment, one row each, its lesson linking to it. */
export function ExperimentTable({ experiments, openHref }: ExperimentTableProps) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Topic</TableHead>
            <TableHead>Where</TableHead>
            <TableHead>State</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {experiments.map((experiment) => (
            <TableRow key={experiment.experiment_id}>
              <TableCell className="align-top font-medium whitespace-normal text-(--ink) max-w-md">
                <Link
                  className={LINK}
                  href={
                    openHref
                      ? openHref(experiment)
                      : `/research/experiments/${experiment.experiment_id}`
                  }
                >
                  {experimentTitle(experiment)}
                </Link>
                <p className="font-mono text-xs font-normal text-(--muted)">
                  {experiment.experiment_code}
                  {experiment.evaluation_mode && MODE_LABEL[experiment.evaluation_mode]
                    ? ` · ${MODE_LABEL[experiment.evaluation_mode]}`
                    : ""}
                </p>
              </TableCell>
              <TableCell className="text-(--ink-2)">
                {experiment.school_name ?? "—"}
                <p className="text-xs text-(--muted)">
                  {join([experiment.grade_level, experiment.subject_name, experiment.term])}
                </p>
              </TableCell>
              <TableCell className="text-(--ink-2)">{stateOf(experiment)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
