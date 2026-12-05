

import { TableBody, TableCell, TableHead, TableRow } from "@/shared/components/ui/table";
import { sortedUnique } from "@/shared/lib/sortedText";

import { overallMeans } from "./lessonResults";
import { bothFavourable, favourable, Share } from "./proportions";
import { ColumnHeads, RowName, ScrollTable } from "./ResultTable";
import { formatPercent, part2Rows, type SideView } from "./shareView";
import { ConditionMean, InstrumentCriterion, LessonResults } from "./types";

function Percent({ share }: { share: Share }) {
  return (
    <span className="whitespace-nowrap">
      <span className="font-medium text-foreground">{formatPercent(share)}</span>
      <span className="ml-1.5 text-xs text-muted-foreground">
        {share.count}/{share.of}
      </span>
    </span>
  );
}

function ShareCell({ mean, read }: { mean: ConditionMean | undefined; read: (mean: ConditionMean) => Share }) {
  if (!mean) return <>—</>;
  return <Percent share={read(mean)} />;
}

function ShareRows({
  name,
  conditions,
  of,
}: {
  conditions: string[];
  name: string;
  of: (condition: string) => ConditionMean | undefined;
}) {
  const paired = conditions.some((condition) => (of(condition)?.double_rated ?? 0) > 0);
  const cells = (read: (mean: ConditionMean) => Share) =>
    conditions.map((condition) => (
      <TableCell key={condition}>
        <ShareCell mean={of(condition)} read={read} />
      </TableCell>
    ));
  return (
    <>
      <TableRow>
        <RowName>{name}</RowName>
        {cells(favourable)}
      </TableRow>
      {paired && (
        <TableRow>
          <TableHead className="pl-4 text-left font-normal text-muted-foreground" scope="row">
            both raters
          </TableHead>
          {cells(bothFavourable)}
        </TableRow>
      )}
    </>
  );
}

/** Part 1: each criterion's scores at 4 or 5 by condition, and cells both raters scored so. */
export function FavourableShares({
  results,
  criteria,
}: {
  criteria: InstrumentCriterion[];
  results: LessonResults;
}) {
  const conditions = sortedUnique(results.part_1.map((mean) => mean.condition));
  const overall = overallMeans(results.part_1);
  const of = (criterionId: string) => (condition: string) =>
    results.part_1.find((m) => m.criterion_id === criterionId && m.condition === condition);
  return (
    <ScrollTable>
      <ColumnHeads columns={conditions} label="Scored 4 or 5" />
      <TableBody>
        {criteria.map((criterion) => (
          <ShareRows
            key={criterion.id}
            conditions={conditions}
            name={criterion.name}
            of={of(criterion.id)}
          />
        ))}
        <ShareRows
          conditions={conditions}
          name="All criteria"
          of={(condition) => overall.get(condition)}
        />
      </TableBody>
    </ScrollTable>
  );
}

/** A side's comparisons as a share of the criterion's, with how many were clear. */
function Side({ side }: { side: SideView }) {
  return (
    <>
      <Percent share={side.share} />
      {side.showClearly && <span className="ml-1.5 text-xs text-muted-foreground">{side.clearly} clearly</span>}
    </>
  );
}

/** Part 2: each criterion's comparisons split by the note preferred, as shares. */
export function Part2Choices({
  results,
  criteria,
}: {
  criteria: InstrumentCriterion[];
  results: LessonResults;
}) {
  return (
    <ScrollTable>
      <ColumnHeads columns={["P1 better", "Same", "P0 better"]} label="Criterion" />
      <TableBody>
        {part2Rows(results, criteria).map((row) => (
          <TableRow key={row.id}>
            <RowName>{row.name}</RowName>
            <TableCell className="whitespace-nowrap">
              <Side side={row.p1} />
            </TableCell>
            <TableCell>
              <Percent share={row.same} />
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <Side side={row.p0} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </ScrollTable>
  );
}
