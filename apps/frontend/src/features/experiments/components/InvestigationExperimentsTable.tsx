import { Link } from "@/shared/router";

import { LINK } from "@/shared/components/ui/link-style";
import type { StudyRatingsTally } from "@/features/study-ratings/types";

import { InvestigationExperimentRow } from "../lib/experiments";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const placeOf = (experiment: InvestigationExperimentRow) =>
  [experiment.school_name, experiment.subject_name].filter(Boolean).join(" · ") || "—";

/**
 * A study's topics, one row per lesson, linked to the lesson's experiment. A column every row
 * shares says nothing and is left out: the school and subject when there is one, the status
 * when every run succeeded. With the study's tallies, each row counts its ratings too.
 */
export function InvestigationExperimentsTable({
  experiments,
  tallies = [],
}: {
  experiments: InvestigationExperimentRow[];
  tallies?: StudyRatingsTally[];
}) {
  if (experiments.length === 0) {
    return <p className="text-sm text-muted-foreground">No experiments yet.</p>;
  }
  const rows = [...experiments].sort((a, b) => a.experiment_code.localeCompare(b.experiment_code));
  const showPlace = new Set(rows.map(placeOf)).size > 1;
  const showStatus = rows.some((row) => row.status !== "succeeded");
  const tally = new Map(tallies.map((each) => [each.plan_version_id, each]));
  const showRatings = tallies.length > 0;

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Topic</TableHead>
            {showPlace ? <TableHead>School · subject</TableHead> : null}
            {showStatus ? <TableHead>Status</TableHead> : null}
            {showRatings ? (
              <>
                <TableHead>Scores</TableHead>
                <TableHead>Comparisons</TableHead>
                <TableHead>Raters</TableHead>
              </>
            ) : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const counts = row.plan_version_id ? tally.get(row.plan_version_id) : undefined;
            return (
              <TableRow key={row.experiment_id}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">
                  <Link href={`/research/experiments/${row.experiment_id}`} className={LINK}>
                    {row.lesson_title ?? row.experiment_code}
                  </Link>
                  {row.is_sandbox ? (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">sandbox</span>
                  ) : null}
                </TableCell>
                {showPlace ? <TableCell className="text-muted-foreground">{placeOf(row)}</TableCell> : null}
                {showStatus ? <TableCell className="text-muted-foreground">{row.status}</TableCell> : null}
                {showRatings ? (
                  <>
                    <TableCell>{counts?.scores ?? 0}</TableCell>
                    <TableCell>{counts?.judgements ?? 0}</TableCell>
                    <TableCell>{counts?.raters ?? 0}</TableCell>
                  </>
                ) : null}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
