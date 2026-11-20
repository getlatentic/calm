

import { outcomeCounts, overallMeans } from "./lessonResults";
import { Share, bothFavourable, favourable, shareOf } from "./proportions";
import { ConditionMean, InstrumentCriterion, LessonResults } from "./types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

function Percent({ share }: { share: Share }) {
  return (
    <span className="whitespace-nowrap">
      <span className="font-medium text-foreground">{share.percent.toFixed(1)}%</span>
      <span className="ml-1.5 text-xs text-muted-foreground">
        {share.count}/{share.of}
      </span>
    </span>
  );
}

function ShareRows({
  name,
  conditions,
  of,
}: {
  name: string;
  conditions: string[];
  of: (condition: string) => ConditionMean | undefined;
}) {
  const paired = conditions.some((condition) => (of(condition)?.double_rated ?? 0) > 0);
  const cells = (read: (mean: ConditionMean) => Share) =>
    conditions.map((condition) => {
      const mean = of(condition);
      return (
        <TableCell key={condition} >
          {mean ? <Percent share={read(mean)} /> : "—"}
        </TableCell>
      );
    });
  return (
    <>
      <TableRow>
        <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
          {name}
        </TableHead>
        {cells(favourable)}
      </TableRow>
      {paired ? (
        <TableRow>
          <TableHead scope="row" className="pl-4 text-left font-normal text-muted-foreground">
            both raters
          </TableHead>
          {cells(bothFavourable)}
        </TableRow>
      ) : null}
    </>
  );
}

/** Part 1: each criterion's scores at 4 or 5 by condition, and cells both raters scored so. */
export function FavourableShares({
  results,
  criteria,
}: {
  results: LessonResults;
  criteria: InstrumentCriterion[];
}) {
  const conditions = [...new Set(results.part_1.map((mean) => mean.condition))].sort();
  const overall = overallMeans(results.part_1);
  const of = (criterionId: string) => (condition: string) =>
    results.part_1.find((m) => m.criterion_id === criterionId && m.condition === condition);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-2/5">Scored 4 or 5</TableHead>
            {conditions.map((condition) => (
              <TableHead key={condition} >
                {condition}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {criteria.map((criterion) => (
            <ShareRows
              key={criterion.id}
              name={criterion.name}
              conditions={conditions}
              of={of(criterion.id)}
            />
          ))}
          <ShareRows
            name="All criteria"
            conditions={conditions}
            of={(condition) => overall.get(condition)}
          />
        </TableBody>
      </Table>
    </div>
  );
}

/** A side's comparisons as a share of the criterion's, with how many were clear. */
function Side({ clearly, slightly, of }: { clearly: number; slightly: number; of: number }) {
  return (
    <>
      <Percent share={shareOf(clearly + slightly, of)} />
      {clearly + slightly > 0 ? (
        <span className="ml-1.5 text-xs text-muted-foreground">{clearly} clearly</span>
      ) : null}
    </>
  );
}

/** Part 2: each criterion's comparisons split by the note preferred, as shares. */
export function Part2Choices({
  results,
  criteria,
}: {
  results: LessonResults;
  criteria: InstrumentCriterion[];
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-2/5">Criterion</TableHead>
            <TableHead>P1 better</TableHead>
            <TableHead>Same</TableHead>
            <TableHead>P0 better</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {criteria.map((criterion) => {
            const counts = outcomeCounts(results.part_2, criterion.id);
            const [p1Clearly, p1Slightly, same, p0Slightly, p0Clearly] = counts;
            const total = counts.reduce((sum, count) => sum + count, 0);
            return (
              <TableRow key={criterion.id}>
                <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
                  {criterion.name}
                </TableHead>
                <TableCell className="whitespace-nowrap">
                  <Side clearly={p1Clearly} slightly={p1Slightly} of={total} />
                </TableCell>
                <TableCell>
                  <Percent share={shareOf(same, total)} />
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  <Side clearly={p0Clearly} slightly={p0Slightly} of={total} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
