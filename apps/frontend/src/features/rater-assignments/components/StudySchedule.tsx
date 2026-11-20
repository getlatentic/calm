import { Link } from "@/shared/router";

import { LINK } from "@/shared/components/ui/link-style";
import type { RatedSet, RaterSchedule } from "@/features/study-ratings/types";

import { candidateOrder, part1Grid, part2ByLearner, raterLoads } from "../lib/studySchedule";
import type { H2AssignmentSlot } from "../types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";

const SHORT: Record<RatedSet["state"], string | null> = {
  complete: null,
  partial: "partly answered",
  untouched: "unanswered",
};

function Returned({ set }: { set: RatedSet }) {
  const short = SHORT[set.state];
  return short ? <span className="text-warning"> · {short}</span> : null;
}

/** Part 1: every note by condition and draw, the two raters who scored it, and each rater's load. */
export function Part1Schedule({ sets, base }: { sets: RatedSet[]; base: string }) {
  const grid = part1Grid(sets);
  const loads = raterLoads(sets);
  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Condition</TableHead>
              {grid.draws.map((draw) => (
                <TableHead key={draw} >
                  Draw {draw}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {grid.conditions.map((condition) => (
              <TableRow key={condition}>
                <TableHead scope="row" className="align-top font-medium whitespace-normal text-foreground">
                  {condition}
                </TableHead>
                {grid.draws.map((draw) => (
                  <TableCell key={draw} className="whitespace-nowrap">
                    {grid.ratedBy(condition, draw).map((set) => (
                      <p key={set.packet} title={set.date_completed ?? undefined}>
                        {set.rater_name}
                        <Returned set={set} />
                      </p>
                    ))}
                    <Link href={`${base}/${condition.toLowerCase()}?draw=${draw}`} className={LINK}>
                      Read
                    </Link>
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rater</TableHead>
              <TableHead>Notes</TableHead>
              <TableHead>Completed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loads.map((load) => (
              <TableRow key={load.rater}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">{load.rater}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {load.notes}
                  {load.short > 0 ? (
                    <span className="text-warning"> · {load.short} partly answered</span>
                  ) : null}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {load.dates.length > 0 ? load.dates.join(" · ") : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ComparedBy({ set }: { set: RatedSet }) {
  const order = candidateOrder(set);
  return (
    <p title={set.date_completed ?? undefined}>
      {set.rater_name}
      {order ? <span className="text-muted-foreground"> · {order}</span> : null}
      <Returned set={set} />
    </p>
  );
}

/** Part 2: each learner, and the two raters who compared their P0 and P1. */
export function Part2Schedule({
  sets,
  slots,
  base,
}: {
  sets: RatedSet[];
  slots: H2AssignmentSlot[];
  base: string;
}) {
  const learners = part2ByLearner(sets);
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Learner</TableHead>
            <TableHead>Case</TableHead>
            <TableHead>Compared by</TableHead>
            <TableHead  />
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...slots]
            .sort((a, b) => a.student_id.localeCompare(b.student_id))
            .map((slot) => (
              <TableRow key={slot.focal_case_id}>
                <TableCell className="align-top font-medium whitespace-normal text-foreground">{slot.student_full_name ?? slot.student_id}</TableCell>
                <TableCell className="capitalize">{slot.focal_case_type}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {(learners.get(slot.student_id) ?? []).map((set) => (
                    <ComparedBy key={set.packet} set={set} />
                  ))}
                </TableCell>
                <TableCell className="text-right">
                  <Link href={`${base}/h2/learners/${slot.student_id}`} className={LINK}>
                    Compare
                  </Link>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** A lesson the study's Part 2 left out, and the lessons it did compare. */
export function NotInPart2({ compared }: { compared: RaterSchedule["compared_lessons"] }) {
  return (
    <p className="text-sm text-muted-foreground">
      Not in the study&apos;s Part 2
      {compared.length > 0 ? (
        <>
          , which compared{" "}
          {compared.map((lesson, index) => (
            <span key={lesson.experiment_id}>
              {index > 0 ? (index === compared.length - 1 ? " and " : ", ") : null}
              <Link
                href={`/research/experiments/${lesson.experiment_id}/raters`}
                className={`${LINK} font-mono`}
              >
                {lesson.experiment_code}
              </Link>
            </span>
          ))}
        </>
      ) : null}
      .
    </p>
  );
}
