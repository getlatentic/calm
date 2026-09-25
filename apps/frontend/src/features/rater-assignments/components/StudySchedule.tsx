import { Link } from "@/shared/router";

import type { RatedSet, RaterSchedule } from "@/features/study-ratings/types";

import { p1ShownAs, part1Grid, part2ByLearner, raterLoads } from "../lib/studySchedule";
import type { H2AssignmentSlot } from "../types";

const TABLE = "w-full border-collapse text-sm";
const TH =
  "border-b border-(--line) px-3 pb-2 text-left text-[11px] font-medium uppercase tracking-[0.08em] whitespace-nowrap text-(--muted)";
const TD = "border-b border-(--line) px-3 py-3 align-top whitespace-nowrap";

const SHORT: Record<RatedSet["state"], string | null> = {
  complete: null,
  partial: "partly answered",
  untouched: "returned unanswered",
};

function Returned({ set }: { set: RatedSet }) {
  const short = SHORT[set.state];
  return short ? <span className="text-(--warning-ink)"> · {short}</span> : null;
}

/** Part 1: every note by condition and draw, and the two raters who scored it. */
export function Part1Schedule({ sets, base }: { sets: RatedSet[]; base: string }) {
  const grid = part1Grid(sets);
  const loads = raterLoads(sets);
  return (
    <div className="space-y-5">
      <div className="overflow-x-auto">
        <table className={TABLE}>
          <thead>
            <tr>
              <th className={TH}>Condition</th>
              {grid.draws.map((draw) => (
                <th key={draw} className={TH}>
                  Draw {draw}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.conditions.map((condition) => (
              <tr key={condition}>
                <th scope="row" className={`${TD} text-left font-semibold text-(--ink)`}>
                  {condition}
                </th>
                {grid.draws.map((draw) => (
                  <td key={draw} className={TD}>
                    <ul className="space-y-0.5">
                      {grid.ratedBy(condition, draw).map((set) => (
                        <li key={set.packet} title={set.date_completed ?? undefined}>
                          {set.rater_name}
                          <Returned set={set} />
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={`${base}/${condition.toLowerCase()}?draw=${draw}`}
                      className="mt-1 inline-block text-xs text-(--accent-deep) hover:underline"
                    >
                      Read the note →
                    </Link>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="overflow-x-auto">
        <table className={TABLE}>
          <thead>
            <tr>
              <th className={TH}>Rater</th>
              <th className={TH}>Notes</th>
              <th className={TH}>Came back</th>
              <th className={TH}>Completed, as written</th>
            </tr>
          </thead>
          <tbody>
            {loads.map((load) => (
              <tr key={load.rater}>
                <td className={`${TD} font-medium text-(--ink)`}>{load.rater}</td>
                <td className={TD}>{load.notes}</td>
                <td className={TD}>
                  {load.short === 0 ? (
                    "every row answered"
                  ) : (
                    <span className="text-(--warning-ink)">{load.short} not fully answered</span>
                  )}
                </td>
                <td className={`${TD} text-(--ink-2)`}>
                  {load.dates.length > 0 ? load.dates.join(" · ") : "not written"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ComparedBy({ set }: { set: RatedSet }) {
  const shownAs = p1ShownAs(set);
  return (
    <div>
      <p className="font-medium text-(--ink)">{set.rater_name}</p>
      <p className="text-xs text-(--ink-2)">
        {shownAs ? `P1 shown as ${shownAs}` : set.packet}
        <Returned set={set} />
        {set.date_completed ? ` · ${set.date_completed}` : ""}
      </p>
    </div>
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
  const width = Math.max(0, ...[...learners.values()].map((rated) => rated.length));
  return (
    <div className="overflow-x-auto">
      <table className={TABLE}>
        <thead>
          <tr>
            <th className={TH}>Learner</th>
            <th className={TH}>Case</th>
            {Array.from({ length: width }, (_, index) => (
              <th key={index} className={TH}>
                Rater {index + 1}
              </th>
            ))}
            <th className={TH} />
          </tr>
        </thead>
        <tbody>
          {slots.map((slot) => {
            const rated = learners.get(slot.student_id) ?? [];
            return (
              <tr key={slot.focal_case_id}>
                <td className={TD}>
                  <p className="font-medium text-(--ink)">
                    {slot.student_full_name ?? slot.student_id}
                  </p>
                  <p className="font-mono text-[11px] text-(--muted)">{slot.student_id}</p>
                </td>
                <td className={`${TD} capitalize`}>{slot.focal_case_type}</td>
                {Array.from({ length: width }, (_, index) => (
                  <td key={index} className={TD}>
                    {rated[index] ? <ComparedBy set={rated[index]} /> : "—"}
                  </td>
                ))}
                <td className={`${TD} text-right`}>
                  <Link
                    href={`${base}/h2/learners/${slot.student_id}`}
                    className="text-xs whitespace-nowrap text-(--accent-deep) hover:underline"
                  >
                    Compare P0 and P1 →
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Why a lesson has no Part 2 schedule, and the lessons whose learners Part 2 compared. */
export function NotInPart2({ compared }: { compared: RaterSchedule["compared_lessons"] }) {
  return (
    <p className="text-sm text-(--ink-2)">
      The study&apos;s Part 2 did not include this lesson, so no rater compared its learner
      notes.
      {compared.length > 0 ? (
        <>
          {" "}
          Part 2 compared learners in{" "}
          {compared.map((lesson, index) => (
            <span key={lesson.experiment_id}>
              {index > 0 ? (index === compared.length - 1 ? " and " : ", ") : null}
              <Link
                href={`/research/experiments/${lesson.experiment_id}/raters`}
                className="font-mono text-(--accent-deep) hover:underline"
              >
                {lesson.experiment_code}
              </Link>
            </span>
          ))}
          .
        </>
      ) : null}
    </p>
  );
}
