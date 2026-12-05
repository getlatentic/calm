import { Link } from "@/shared/router";

import { Section } from "@/shared/components/ui/Section";
import { Button } from "@/shared/components/ui/button";
import { LINK } from "@/shared/components/ui/link-style";

import { runSucceeded } from "../lib/conditionRuns";
import { conditionCodes, drawReadHref, runOfCondition } from "../lib/studyDraws";
import { ExperimentConditionRun, ExperimentExecution } from "../lib/experiments";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const readable = (run: ExperimentConditionRun | undefined): run is ExperimentConditionRun & { artefact_id: string } =>
  Boolean(run?.artefact_id && runSucceeded(run.status));

type ExportProps = {
  onExportPack: (artefactId: string) => void;
  exportingArtefactId: string | null;
};

function DrawCell({
  run,
  readHref,
  packs,
}: {
  run: ExperimentConditionRun | undefined;
  readHref: string;
  packs: ExportProps;
}) {
  if (!readable(run)) {
    const statusLabel = run?.status ?? "—";
    return (
      <TableCell>
        <span className="text-muted-foreground">{statusLabel}</span>
      </TableCell>
    );
  }
  const isExporting = packs.exportingArtefactId === run.artefact_id;
  const exportLabel = isExporting ? "Exporting…" : "PDF";
  return (
    <TableCell>
      <span className="flex gap-4">
        <Link href={readHref} className={LINK}>
          Read
        </Link>
        <Button
          variant="link"
          onClick={() => packs.onExportPack(run.artefact_id)}
          disabled={isExporting}
          className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
        >
          {exportLabel}
        </Button>
      </span>
    </TableCell>
  );
}

function ConditionDrawRow({
  condition,
  draws,
  experimentBaseHref,
  packs,
}: {
  condition: string;
  draws: ExperimentExecution[];
  experimentBaseHref: string;
  packs: ExportProps;
}) {
  return (
    <TableRow>
      <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
        {condition}
      </TableHead>
      {draws.map((draw) => (
        <DrawCell
          key={draw.execution_id}
          run={runOfCondition(draw, condition)}
          readHref={drawReadHref(experimentBaseHref, condition, draw)}
          packs={packs}
        />
      ))}
    </TableRow>
  );
}

/** An imported study's class notes: one row per condition, one column per draw. */
export function StudyDraws({
  draws,
  experimentBaseHref,
  onExportPack,
  exportingArtefactId,
}: ExportProps & {
  draws: ExperimentExecution[];
  experimentBaseHref: string;
}) {
  const conditions = conditionCodes(draws);
  const packs = { onExportPack, exportingArtefactId };

  return (
    <Section title="Class revision notes" aside={`${conditions.length} conditions × ${draws.length} draws`}>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Condition</TableHead>
              {draws.map((draw) => (
                <TableHead key={draw.execution_id} >
                  Draw {draw.attempt_number}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {conditions.map((condition) => (
              <ConditionDrawRow
                key={condition}
                condition={condition}
                draws={draws}
                experimentBaseHref={experimentBaseHref}
                packs={packs}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}
