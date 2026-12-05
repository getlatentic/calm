import type { InvestigationDetail } from "@/features/experiments/lib/experiments";
import type { StudyRatingsTally } from "@/features/study-ratings/types";

import { ProvenanceSection } from "@/features/experiments/components/ProvenanceSection";
import { StudyWideResults } from "@/features/study-ratings/StudyWideResults";
import { TableSkeleton } from "@/shared/components/data-table/TableSkeleton";
import { Section } from "@/shared/components/ui/Section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { assertNever } from "@/shared/lib/assertNever";

import type { LessonRow } from "./lessonRows";
import type { StudyDesign } from "./studyData";

import { resolveDesignView } from "./designView";
import { LimitsSection, PartList, PartRow, ScopeItem, ScopeList, StepStack } from "./StepParts";
import { LessonRecord } from "./useLessonRecord";

function LessonsTable({ rows }: { rows: LessonRow[] }) {
  return (
    <Section title="Lessons">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Topic</TableHead>
              <TableHead>Objectives</TableHead>
              <TableHead>Class notes</TableHead>
              <TableHead>Part 1 forms</TableHead>
              <TableHead>Learners</TableHead>
              <TableHead>Part 2 forms</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">{row.topic}</TableCell>
                <TableCell>{row.objectives}</TableCell>
                <TableCell>{row.classNotes}</TableCell>
                <TableCell>{row.part1Sets}</TableCell>
                <TableCell>{row.learners}</TableCell>
                <TableCell>{row.part2Sets}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}

function DesignTable({
  scope,
  parts,
  rows,
}: {
  parts: [string, string][];
  rows: LessonRow[];
  scope: [number, string][];
}) {
  return (
    <StepStack gap={10}>
      <ScopeList>
        {scope.map(([count, label]) => (
          <ScopeItem key={label} count={count} label={label} />
        ))}
      </ScopeList>
      <PartList>
        {parts.map(([part, what]) => (
          <PartRow key={part} part={part} what={what} />
        ))}
      </PartList>
      <LessonsTable rows={rows} />
    </StepStack>
  );
}

/** What the study was: its scope counted from the record, its two parts, and each lesson's share. */
export function DesignStep({
  investigation,
  design,
}: {
  design: StudyDesign | undefined;
  investigation: InvestigationDetail;
}) {
  const view = resolveDesignView(investigation, design);
  switch (view.kind) {
    case "loading":
      return <TableSkeleton label="Loading the study design" />;
    case "ready":
      return <DesignTable parts={view.parts} rows={view.rows} scope={view.scope} />;
    default:
      return assertNever(view);
  }
}

/** The study's ratings across all its lessons, each objective a data point. */
export function ResultsStep({ investigationId }: { investigationId: string }) {
  return (
    <StepStack gap={10}>
      <StudyWideResults investigationId={investigationId} />
    </StepStack>
  );
}

/** What the study did not cover, read from its record rather than asserted. */
function limitsOf(investigation: InvestigationDetail, tallies: StudyRatingsTally[], record: LessonRecord): string[] {
  const lessons = investigation.experiments.length;
  const compared = tallies.filter((tally) => tally.judgements > 0).length;
  const schools = new Set(investigation.experiments.map((experiment) => experiment.school_name));
  const classes = new Set(investigation.experiments.map((experiment) => experiment.class_name));
  const schoolCount = schools.size === 1 ? "One school" : `${schools.size} schools`;
  const classCount = classes.size === 1 ? "one class" : `${classes.size} classes`;
  const limits = [
    `Part 2 compared learners in ${compared} of ${lessons} lessons, those with marked class work.`,
    `${schoolCount}, ${classCount}.`,
  ];
  if (record.conditions.length > 0 && !record.conditions.includes("C4")) {
    limits.unshift("C4, the teacher-reviewed class note, was not run.");
  }
  return limits;
}

/** Where the study came from, and what it did not cover. */
export function ProvenanceStep({
  investigation,
  tallies,
  record,
}: {
  investigation: InvestigationDetail;
  record: LessonRecord;
  tallies: StudyRatingsTally[];
}) {
  return (
    <StepStack gap={8}>
      {record.experiment && <ProvenanceSection experimentId={record.experiment.experiment_id} />}
      <LimitsSection limits={limitsOf(investigation, tallies, record)} />
    </StepStack>
  );
}
