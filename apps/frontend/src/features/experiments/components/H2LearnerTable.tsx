import { Link } from "@/shared/router";

import { Section } from "@/shared/components/ui/Section";
import { LINK } from "@/shared/components/ui/link-style";

import { ExperimentConditionRun, ExperimentFocalCase } from "../lib/experiments";
import { h2LearnerRows, type H2LearnerRow } from "../lib/h2LearnerRows";
import { Note } from "./ExperimentText";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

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

function CompareCell({ row, href }: { row: H2LearnerRow; href: string }) {
  if (!row.canCompare) {
    return <span className="text-muted-foreground">{row.unmadeLabel}</span>;
  }
  return (
    <Link href={href} className={LINK}>
      Compare P0 and P1 →
    </Link>
  );
}

function LearnerRow({ row, experimentBaseHref }: { row: H2LearnerRow; experimentBaseHref: string }) {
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
        <CompareCell row={row} href={compareHref} />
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
  focalCases: ExperimentFocalCase[];
  runs: ExperimentConditionRun[];
  experimentBaseHref: string;
}) {
  if (focalCases.length === 0) {
    return <Note>No focal learners were chosen for this run.</Note>;
  }
  const rows = h2LearnerRows(focalCases, runs);

  return (
    <Section title="Focal learners" aside={`${focalCases.length} learners`}>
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
              <LearnerRow key={row.focalCaseId} row={row} experimentBaseHref={experimentBaseHref} />
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}
