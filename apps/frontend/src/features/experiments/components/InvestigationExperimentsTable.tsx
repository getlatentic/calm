import type { StudyRatingsTally } from "@/features/study-ratings/types";

import { LINK } from "@/shared/components/ui/link-style";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Link } from "@/shared/router";

import { InvestigationExperimentRow } from "../lib/experiments";
import { investigationTable } from "../lib/investigationExperimentRows";
import { Note } from "./ExperimentText";

type Columns = Omit<ReturnType<typeof investigationTable>, "rows">;

function ExperimentsHeader({ columns }: { columns: Columns }) {
  return (
    <TableHeader>
      <TableRow>
        <TableHead>Topic</TableHead>
        {columns.showPlace && <TableHead>School · subject</TableHead>}
        {columns.showStatus && <TableHead>Status</TableHead>}
        {columns.showRatings && (
          <>
            <TableHead>Scores</TableHead>
            <TableHead>Comparisons</TableHead>
            <TableHead>Raters</TableHead>
          </>
        )}
      </TableRow>
    </TableHeader>
  );
}

function ExperimentRow({ row, columns }: { columns: Columns; row: ReturnType<typeof investigationTable>["rows"][number]; }) {
  return (
    <TableRow>
      <TableCell className="align-top font-medium whitespace-normal text-foreground">
        <Link className={LINK} href={`/research/experiments/${row.experimentId}`}>
          {row.title}
        </Link>
        {row.isSandbox && (
          <span className="ml-2 text-xs font-normal text-muted-foreground">sandbox</span>
        )}
      </TableCell>
      {columns.showPlace && <TableCell className="text-muted-foreground">{row.place}</TableCell>}
      {columns.showStatus && <TableCell className="text-muted-foreground">{row.status}</TableCell>}
      {columns.showRatings && (
        <>
          <TableCell>{row.scores}</TableCell>
          <TableCell>{row.judgements}</TableCell>
          <TableCell>{row.raters}</TableCell>
        </>
      )}
    </TableRow>
  );
}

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
    return <Note>No experiments yet.</Note>;
  }
  const { rows, ...columns } = investigationTable(experiments, tallies);

  return (
    <div className="overflow-x-auto">
      <Table>
        <ExperimentsHeader columns={columns} />
        <TableBody>
          {rows.map((row) => (
            <ExperimentRow key={row.experimentId} columns={columns} row={row} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
