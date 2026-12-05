import { Button } from "@/shared/components/ui/button";
import { LINK } from "@/shared/components/ui/link-style";
import { Section } from "@/shared/components/ui/Section";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Link } from "@/shared/router";

import { runSucceeded } from "../lib/conditionRuns";
import { ExperimentConditionRun, ExperimentExecution } from "../lib/experiments";
import { conditionCodes, drawReadHref, runOfCondition } from "../lib/studyDraws";

const readable = (run: ExperimentConditionRun | undefined): run is ExperimentConditionRun & { artefact_id: string } =>
  Boolean(run?.artefact_id && runSucceeded(run.status));

type ExportProps = {
  exportingArtefactId: null | string;
  onExportPack: (artefactId: string) => void;
};

function DrawCell({
  run,
  readHref,
  packs,
}: {
  packs: ExportProps;
  readHref: string;
  run: ExperimentConditionRun | undefined;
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
        <Link className={LINK} href={readHref}>
          Read
        </Link>
        <Button
          className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
          disabled={isExporting}
          variant="link"
          onClick={() => packs.onExportPack(run.artefact_id)}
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
      <TableHead className="align-top font-medium whitespace-normal text-foreground" scope="row">
        {condition}
      </TableHead>
      {draws.map((draw) => (
        <DrawCell
          key={draw.execution_id}
          packs={packs}
          readHref={drawReadHref(experimentBaseHref, condition, draw)}
          run={runOfCondition(draw, condition)}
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
    <Section aside={`${conditions.length} conditions × ${draws.length} draws`} title="Class revision notes">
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
