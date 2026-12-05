import type { ReactNode } from "react";

import { Notice } from "@/features/evaluation/components/Notice";
import { TableBody, TableCell, TableRow } from "@/shared/components/ui/table";

import { judgementCell, raterColumns, raterSetView, type RatingCell, scoreCell } from "./ratingCells";
import { cellOf, ratersOf } from "./ratingGrid";
import { ColumnHeads, RowName, ScrollTable } from "./ResultTable";
import { ComparativeJudgement, CriterionScore, InstrumentCriterion, RatingDocument } from "./types";

/** Each rater's name as their rating documents give it, by rater id. */
export function raterNames(documents: RatingDocument[]): Map<string, string> {
  return new Map(documents.map((document) => [document.rater, document.rater_name]));
}

function Comment({ text }: { text: null | string }) {
  return text ? <p className="mt-0.5 text-xs text-muted-foreground">{text}</p> : null;
}

function Verdict({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span className="font-medium text-foreground" title={title}>
      {children}
    </span>
  );
}

function CellContent({ cell }: { cell: RatingCell }) {
  return (
    <>
      <Verdict title={cell.title}>{cell.verdict}</Verdict>
      <Comment text={cell.comment} />
    </>
  );
}

/** A row per criterion and a column per rater; `cell` draws one rater's answer on one criterion. */
function RaterGrid({
  raters,
  names,
  criteria,
  cell,
}: {
  cell: (rater: string, criterionId: string) => ReactNode;
  criteria: InstrumentCriterion[];
  names: Map<string, string>;
  raters: string[];
}) {
  return (
    <ScrollTable fixed>
      <ColumnHeads columns={raterColumns(raters, names)} label="Criterion" />
      <TableBody>
        {criteria.map((criterion) => (
          <TableRow key={criterion.id}>
            <RowName>
              <span title={criterion.question}>{criterion.name}</span>
            </RowName>
            {raters.map((rater) => (
              <TableCell key={rater}>{cell(rater, criterion.id)}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </ScrollTable>
  );
}

/** One objective's scores: a row per criterion, a column per rater, comments under each score. */
export function ObjectiveScores({
  scores,
  criteria,
  names,
}: {
  criteria: InstrumentCriterion[];
  names: Map<string, string>;
  scores: CriterionScore[];
}) {
  if (scores.length === 0) {
    return <Notice>No scores.</Notice>;
  }
  return (
    <RaterGrid
      cell={(rater, criterionId) => <CellContent cell={scoreCell(cellOf(scores, rater, criterionId))} />}
      criteria={criteria}
      names={names}
      raters={ratersOf(scores)}
    />
  );
}

/** One objective's comparison: a row per criterion, a column per rater, in terms of P0 and P1. */
export function ObjectiveJudgements({
  judgements,
  criteria,
  names,
}: {
  criteria: InstrumentCriterion[];
  judgements: ComparativeJudgement[];
  names: Map<string, string>;
}) {
  if (judgements.length === 0) {
    return <Notice>No comparison.</Notice>;
  }
  return (
    <RaterGrid
      cell={(rater, criterionId) => <CellContent cell={judgementCell(cellOf(judgements, rater, criterionId))} />}
      criteria={criteria}
      names={names}
      raters={ratersOf(judgements)}
    />
  );
}

function RaterSet({ document }: { document: RatingDocument }) {
  const set = raterSetView(document);
  const showShortfall = set.shortfall !== null;
  const showClosing = Boolean(set.closingComment);
  return (
    <li>
      <span className="font-medium text-foreground">{set.name}</span>
      <span className="text-muted-foreground">{set.detail}</span>
      {showShortfall && <span className="text-warning"> · {set.shortfall}</span>}
      {showClosing && <p className="mt-0.5 text-muted-foreground">“{set.closingComment}”</p>}
    </li>
  );
}

/** Who rated the note: each rater's set, when they finished it, and any closing comment. */
export function RaterSets({ documents }: { documents: RatingDocument[] }) {
  if (documents.length === 0) {
    return <Notice>Not rated.</Notice>;
  }
  return (
    <ul className="space-y-1 text-sm">
      {documents.map((document) => (
        <RaterSet key={document.packet} document={document} />
      ))}
    </ul>
  );
}
