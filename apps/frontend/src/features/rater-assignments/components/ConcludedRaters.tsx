import type { ExperimentDetail } from "@/features/experiments/lib/experiments";
import { useStudyRaterSchedule } from "@/features/study-ratings/useStudyRatings";

import type { ExperimentAssignments } from "../types";
import { RaterChips, SECTION_CLASS } from "./RaterChips";
import { NotInPart2, Part1Schedule, Part2Schedule } from "./StudySchedule";

/**
 * An ended experiment's raters, read only: the study's rater schedule for its lesson, or,
 * for an experiment run in the app, whoever was assigned before it ended. Nothing assigns.
 */
export function ConcludedRaters({
  experiment,
  view,
}: {
  experiment: ExperimentDetail;
  view: ExperimentAssignments;
}) {
  const { data: schedule, isLoading } = useStudyRaterSchedule(experiment.plan_version_id);
  const base = `/research/experiments/${experiment.experiment_id}`;
  const sets = schedule?.sets ?? [];
  const fromTheStudy = sets.length > 0;
  const part1 = sets.filter((set) => set.part === 1);
  const part2 = sets.filter((set) => set.part === 2);

  return (
    <>
      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">Raters are fixed</h2>
        <p className="text-sm text-(--muted)">
          This experiment has ended and its lesson is concluded, so no rater can be assigned or
          removed.
          {fromTheStudy
            ? " Below is the study's rater schedule for it: who rated each note, and who compared each learner's notes."
            : null}
        </p>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">
          H1 · {view.h1?.lesson_title ?? "Lesson"}
        </h2>
        {isLoading ? (
          <p className="text-sm text-(--muted)">Loading the rater schedule…</p>
        ) : part1.length > 0 ? (
          <Part1Schedule sets={part1} base={base} />
        ) : (
          <RaterChips raters={view.h1?.raters ?? []} />
        )}
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">H2 · Focal cases</h2>
        {isLoading ? (
          <p className="text-sm text-(--muted)">Loading the rater schedule…</p>
        ) : part2.length > 0 ? (
          <Part2Schedule sets={part2} slots={view.h2} base={base} />
        ) : fromTheStudy ? (
          <NotInPart2 compared={schedule?.compared_lessons ?? []} />
        ) : view.h2.length > 0 ? (
          <ul className="space-y-2">
            {view.h2.map((slot) => (
              <li key={slot.focal_case_id} className="space-y-1">
                <p className="text-sm font-medium text-(--ink)">
                  {slot.student_full_name ?? slot.student_id}
                </p>
                <RaterChips raters={slot.raters} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-(--muted)">No learner notes were compared for this lesson.</p>
        )}
      </section>
    </>
  );
}
