import type { RatedSet, RaterSchedule } from "@/features/study-ratings/types";

import { LINK } from "@/shared/components/ui/link-style";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Link } from "@/shared/router";

import type { H2AssignmentSlot } from "../types";

import { listJoiner } from "../lib/assignmentViews";
import { learnerName, learnersByStudentId } from "../lib/slotView";
import {
  candidateOrder,
  completedTitle,
  conditionHref,
  part1Grid,
  type Part1Grid,
  part2ByLearner,
  raterLoads,
} from "../lib/studySchedule";
import {
  Dim,
  MutedCell,
  NameCell,
  NoWrapCell,
  RowHeading,
  ScheduleLayout,
  ScheduleNote,
  TableScroll,
  Warning,
} from "./ScheduleParts";

const SHORT: Record<RatedSet["state"], null | string> = {
  complete: null,
  partial: "partly answered",
  untouched: "unanswered",
};

function Returned({ set }: { set: RatedSet }) {
  const short = SHORT[set.state];
  if (!short) return null;
  return <Warning> · {short}</Warning>;
}

type RaterLoadRow = ReturnType<typeof raterLoads>[number] & { completed: string; hasShort: boolean; };

function ConditionGrid({ grid, base }: { base: string; grid: Part1Grid; }) {
  return (
    <TableScroll>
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
              <RowHeading>{condition}</RowHeading>
              {grid.draws.map((draw) => (
                <TableCell key={draw} className="whitespace-nowrap">
                  {grid.ratedBy(condition, draw).map((set) => (
                    <p key={set.packet} title={completedTitle(set)}>
                      {set.rater_name}
                      <Returned set={set} />
                    </p>
                  ))}
                  <Link className={LINK} href={conditionHref(base, condition, draw)}>
                    Read
                  </Link>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

function LoadTable({ loads }: { loads: RaterLoadRow[] }) {
  return (
    <TableScroll>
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
              <NameCell>{load.rater}</NameCell>
              <NoWrapCell>
                {load.notes}
                {load.hasShort && <Warning> · {load.short} partly answered</Warning>}
              </NoWrapCell>
              <MutedCell>{load.completed}</MutedCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

/** Part 1: every note by condition and draw, the two raters who scored it, and each rater's load. */
export function Part1Schedule({ sets, base }: { base: string; sets: RatedSet[]; }) {
  const grid = part1Grid(sets);
  const loads = raterLoads(sets).map((load) => ({
    ...load,
    hasShort: load.short > 0,
    completed: load.dates.length > 0 ? load.dates.join(" · ") : "—",
  }));
  return (
    <ScheduleLayout>
      <ConditionGrid base={base} grid={grid} />
      <LoadTable loads={loads} />
    </ScheduleLayout>
  );
}

function ComparedBy({ set }: { set: RatedSet }) {
  const order = candidateOrder(set);
  const hasOrder = order !== null;
  return (
    <p title={completedTitle(set)}>
      {set.rater_name}
      {hasOrder && <Dim> · {order}</Dim>}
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
  base: string;
  sets: RatedSet[];
  slots: H2AssignmentSlot[];
}) {
  const learners = part2ByLearner(sets);
  const rows = learnersByStudentId(slots).map((slot) => ({
    slot,
    name: learnerName(slot),
    comparedBy: learners.get(slot.student_id) ?? [],
  }));
  return (
    <TableScroll>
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
          {rows.map(({ slot, name, comparedBy }) => (
            <TableRow key={slot.focal_case_id}>
              <NameCell>{name}</NameCell>
              <TableCell className="capitalize">{slot.focal_case_type}</TableCell>
              <NoWrapCell>
                {comparedBy.map((set) => (
                  <ComparedBy key={set.packet} set={set} />
                ))}
              </NoWrapCell>
              <TableCell className="text-right">
                <Link className={LINK} href={`${base}/h2/learners/${slot.student_id}`}>
                  Compare
                </Link>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableScroll>
  );
}

/** A lesson the study's Part 2 left out, and the lessons it did compare. */
export function NotInPart2({ compared }: { compared: RaterSchedule["compared_lessons"] }) {
  const hasCompared = compared.length > 0;
  const comparedCount = compared.length;
  return (
    <ScheduleNote>
      Not in the study&apos;s Part 2
      {hasCompared && (
        <>
          , which compared{" "}
          {compared.map((lesson, index) => (
            <span key={lesson.experiment_id}>
              {listJoiner(index, comparedCount)}
              <Link
                className={`${LINK} font-mono`}
                href={`/research/experiments/${lesson.experiment_id}/raters`}
              >
                {lesson.experiment_code}
              </Link>
            </span>
          ))}
        </>
      )}
      .
    </ScheduleNote>
  );
}
