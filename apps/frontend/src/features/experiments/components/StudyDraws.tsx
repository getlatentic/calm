import { Link } from "@/shared/router";

import { Section } from "@/shared/components/ui/Section";
import { Button } from "@/shared/components/ui/button";
import { LINK } from "@/shared/components/ui/link-style";

import { ExperimentConditionRun, ExperimentExecution } from "../lib/experiments";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const succeeded = (run: ExperimentConditionRun | undefined) =>
  Boolean(run?.artefact_id && /succeed|complete|done/i.test(run.status));

/** An imported study's class notes: one row per condition, one column per draw. */
export function StudyDraws({
  draws,
  experimentBaseHref,
  onExportPack,
  exportingArtefactId,
}: {
  draws: ExperimentExecution[];
  experimentBaseHref: string;
  onExportPack: (artefactId: string) => void;
  exportingArtefactId: string | null;
}) {
  const conditions = [
    ...new Set(draws.flatMap((draw) => (draw.condition_runs ?? []).map((run) => run.condition_code))),
  ].sort();
  const runOf = (draw: ExperimentExecution, condition: string) =>
    (draw.condition_runs ?? []).find((run) => run.condition_code === condition);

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
              <TableRow key={condition}>
                <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
                  {condition}
                </TableHead>
                {draws.map((draw) => {
                  const run = runOf(draw, condition);
                  return (
                    <TableCell key={draw.execution_id} >
                      {run && succeeded(run) ? (
                        <span className="flex gap-4">
                          <Link
                            href={`${experimentBaseHref}/${condition.toLowerCase()}?draw=${draw.attempt_number}`}
                            className={LINK}
                          >
                            Read
                          </Link>
                          <Button
                            variant="link"
                            onClick={() => onExportPack(run.artefact_id as string)}
                            disabled={exportingArtefactId === run.artefact_id}
                            className="h-auto px-0 font-normal text-muted-foreground hover:text-foreground hover:no-underline"
                          >
                            {exportingArtefactId === run.artefact_id ? "Exporting…" : "PDF"}
                          </Button>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">{run?.status ?? "—"}</span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}
