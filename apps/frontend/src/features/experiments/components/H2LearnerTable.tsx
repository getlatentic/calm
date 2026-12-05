import { LINK } from "@/shared/components/ui/link-style";
import { Section } from "@/shared/components/ui/Section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Link } from "@/shared/router";

import { ExperimentConditionRun, ExperimentFocalCase } from "../lib/experiments";
import { type H2LearnerRow, h2LearnerRows } from "../lib/h2LearnerRows";
import { Note } from "./ExperimentText";

function LearnerName({ row }: { row: H2LearnerRow }) {
  return (
    <>
      {row.displayName}
      {row.learnerName && (
        <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{row.learnerId}</span>
      )}
    </>
  );
}

function CompareCell({ row, href }: { href: string; row: H2LearnerRow; }) {
  if (!row.canCompare) {
    return <span className="text-muted-foreground">{row.unmadeLabel}</span>;
  }
  return (
    <Link className={LINK} href={href}>
      Compare P0 and P1 →
    </Link>
  );
}

function LearnerRow({ row, experimentBaseHref }: { experimentBaseHref: string; row: H2LearnerRow; }) {
  const compareHref = `${experimentBaseHref}/h2/learners/${encodeURIComponent(row.learnerId)}`;
  return (
    <TableRow>
      <TableCell className="align-top font-medium whitespace-normal text-foreground">
        <LearnerName row={row} />
      </TableCell>
      <TableCell className="capitalize">
        {row.focalType}
        {row.bands && (
          <span className="ml-2 text-xs normal-case text-muted-foreground">{row.bands}</span>
        )}
      </TableCell>
      <TableCell className="text-right">
        <CompareCell href={compareHref} row={row} />
      </TableCell>
    </TableRow>
  );
}

/**
 * H2, one row per focal learner: their case, and a way to read their two revision notes side
 * by side. A note not yet made shows where it stands; notes that were made go without saying.
 */
export function H2LearnerTable({
  focalCases,
  runs,
  experimentBaseHref,
}: {
  experimentBaseHref: string;
  focalCases: ExperimentFocalCase[];
  runs: ExperimentConditionRun[];
}) {
  if (focalCases.length === 0) {
    return <Note>No focal learners were chosen for this run.</Note>;
  }
  const rows = h2LearnerRows(focalCases, runs);

  return (
    <Section aside={`${focalCases.length} learners`} title="Focal learners">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Learner</TableHead>
              <TableHead>Case</TableHead>
              <TableHead  />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <LearnerRow key={row.focalCaseId} experimentBaseHref={experimentBaseHref} row={row} />
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}
