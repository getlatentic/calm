import type { ReactNode } from "react";

import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Link } from "@/shared/router";

import { type ConditionGridRow, conditionGridRows } from "../lib/conditionGridRows";
import { conditionRowActions } from "../lib/conditionRowActions";
import { ExperimentConditionRun } from "../lib/experiments";
import { conditionErrorSummary } from "../services/executionError";
import { Note } from "./ExperimentText";

/** Retrying one FAILED condition (research-admin only; omit it to hide retry, e.g. teacher view). */
export type ConditionRetry = {
  retry: (conditionCode: string) => void;
  /** The condition currently retrying (its button shows a spinner/disabled). */
  retryingCode: null | string;
};

/** Exporting one pack's PDF (omit it to hide per-pack export). */
export type ConditionPacks = {
  /** The artefact currently exporting (its button shows a spinner/disabled). */
  exportingArtefactId: null | string;
  exportPack: (artefactId: string) => void;
};

export type ConditionGridContext = {
  /** Whether the teacher has approved C4's pack, which ends its gate. */
  c4Approved?: boolean;
  /** The study draw these runs belong to; its preview links open that draw. */
  draw?: number;
  /** Used to build per-pack preview drill-in links (e.g. `/research/experiments/{id}/c0`). */
  experimentBaseHref: string;
};

type ExperimentConditionGridProps = {
  context: ConditionGridContext;
  packs?: ConditionPacks;
  retry?: ConditionRetry;
  runs: ExperimentConditionRun[];
};

type RowActionsProps = Pick<ExperimentConditionGridProps, "packs" | "retry">;

/** Short id (`AT-xxxxxx…xxxx`); full id on hover via `title`. */
function shortId(id: null | string | undefined): string {
  if (!id) return "—";
  if (id.length <= 13) return id;
  return `${id.slice(0, 7)}…${id.slice(-4)}`;
}

function RunError({ run }: { run: ExperimentConditionRun }) {
  return (
    <div className="mt-1.5 max-w-[36ch] text-[11px] text-destructive">
      {conditionErrorSummary(run.error_message)}
      {run.error_message && (
        <Collapsible className="mt-0.5">
          <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground">
            Technical details
          </CollapsibleTrigger>
          <CollapsibleContent>
            <p className="mt-1 break-words font-mono text-[10px] text-muted-foreground">
              {run.error_message}
            </p>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function RunActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">{children}</div>
  );
}

function RetryButton({
  code,
  retrying,
  onRetry,
}: {
  code: string;
  onRetry: (conditionCode: string) => void;
  retrying: boolean;
}) {
  const label = retrying ? "Retrying…" : `Retry ${code}`;
  return (
    <Button
      className="h-auto px-0 text-xs font-semibold text-destructive underline hover:no-underline"
      disabled={retrying}
      size="sm"
      variant="link"
      onClick={() => onRetry(code)}
    >
      {label}
    </Button>
  );
}

function PreviewLink({ href, code }: { code: string; href: string; }) {
  return (
    <Link className="text-xs font-semibold text-primary hover:underline" href={href}>
      Preview {code} →
    </Link>
  );
}

function ExportButton({
  exporting,
  onExport,
}: {
  exporting: boolean;
  onExport: () => void;
}) {
  const label = exporting ? "Exporting…" : "Export PDF";
  return (
    <Button
      className="h-auto px-0 text-xs font-normal text-muted-foreground underline hover:text-foreground"
      disabled={exporting}
      size="sm"
      variant="link"
      onClick={onExport}
    >
      {label}
    </Button>
  );
}

function ConditionTable({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="font-medium text-muted-foreground">
            <TableHead>Condition</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Pack</TableHead>
            <TableHead className="text-right">Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}

function RowActions({ row, retry, packs }: RowActionsProps & { row: ConditionGridRow }) {
  const { code, artefactId } = row;
  const actions = conditionRowActions({ row, onRetry: retry?.retry, onExportPack: packs?.exportPack });
  const retrying = retry?.retryingCode === code;
  const exporting = packs?.exportingArtefactId === artefactId;
  return (
    <RunActions>
      {actions.retry && <RetryButton code={code} retrying={retrying} onRetry={actions.retry} />}
      {actions.previewHref && <PreviewLink code={code} href={actions.previewHref} />}
      {actions.showReviewNote && (
        <span className="text-[11px] italic text-muted-foreground">Review on Results</span>
      )}
      {actions.exportPack && <ExportButton exporting={exporting} onExport={actions.exportPack} />}
    </RunActions>
  );
}

function ConditionRow({ row, retry, packs }: RowActionsProps & { row: ConditionGridRow }) {
  const { run, code, failed, badge, artefactId } = row;
  const artefactTitle = artefactId ?? undefined;
  return (
    <TableRow>
      <TableCell className="font-medium text-foreground">{code}</TableCell>
      <TableCell>
        <Badge variant={badge.variant}>{badge.label}</Badge>
        {failed && <RunError run={run} />}
      </TableCell>
      <TableCell className="font-mono text-xs text-muted-foreground" title={artefactTitle}>
        {shortId(artefactId)}
      </TableCell>
      <TableCell className="text-right">
        <RowActions packs={packs} retry={retry} row={row} />
      </TableCell>
    </TableRow>
  );
}

/**
 * One row per condition (C0–C4) in a table (design-system `.tbl` style):
 * status chip, the produced pack id, and per-row actions (preview / export /
 * retry). A re-run or retry can leave more than one run per code — we keep the
 * SUCCEEDED run (a condition with a valid pack is done), else the latest.
 */
export function ExperimentConditionGrid({ runs, context, retry, packs }: ExperimentConditionGridProps) {
  const rows = conditionGridRows(runs, { ...context, c4Approved: context.c4Approved ?? false });

  if (rows.length === 0) {
    return (
      <Card>
        <CardContent>
          <Note>No condition runs yet — generate C0–C4 to populate this.</Note>
        </CardContent>
      </Card>
    );
  }

  return (
    <ConditionTable>
      {rows.map((row) => (
        <ConditionRow key={row.run.condition_run_id} packs={packs} retry={retry} row={row} />
      ))}
    </ConditionTable>
  );
}
