import type { ExperimentDetail } from "@/features/experiments/lib/experiments";
import { useStudyRatedSets } from "@/features/study-ratings/useStudyRatings";
import type { RatedSet } from "@/features/study-ratings/types";

import type { ExperimentAssignments } from "../types";
import { PILL_CLASS, RaterChips, SECTION_CLASS } from "./RaterChips";

const ANSWERED: Record<RatedSet["state"], string> = {
  complete: "every row answered",
  partial: "partly answered",
  untouched: "returned unanswered",
};

/** Each class note's condition and draw, e.g. "C2 · draw 3", by its content id. */
function noteNames(experiment: ExperimentDetail): Map<string, string> {
  const names = new Map<string, string>();
  for (const execution of experiment.executions ?? []) {
    if (execution.hypothesis !== "H1") continue;
    for (const run of execution.condition_runs ?? []) {
      if (run.artefact_id) {
        names.set(run.artefact_id, `${run.condition_code} · draw ${execution.attempt_number}`);
      }
    }
  }
  return names;
}

function byRater(sets: RatedSet[]): [string, RatedSet[]][] {
  const groups = new Map<string, RatedSet[]>();
  for (const set of sets) groups.set(set.rater_name, [...(groups.get(set.rater_name) ?? []), set]);
  return [...groups.entries()];
}

function SetPill({ set, label }: { set: RatedSet; label: string }) {
  return (
    <li className={PILL_CLASS} title={`${set.packet} · ${ANSWERED[set.state]}`}>
      <span className="font-medium text-(--ink)">{label}</span>
      <span>· {ANSWERED[set.state]}</span>
      {set.date_completed ? <span>· {set.date_completed}</span> : null}
    </li>
  );
}

/**
 * An ended experiment's raters, read only: who rated its lesson in the study, set by set,
 * beside anyone assigned in the app before it ended. Nothing here assigns.
 */
export function ConcludedRaters({
  experiment,
  view,
}: {
  experiment: ExperimentDetail;
  view: ExperimentAssignments;
}) {
  const { data: sets = [] } = useStudyRatedSets(experiment.plan_version_id);
  const names = noteNames(experiment);
  const part1 = sets.filter((set) => set.part === 1);
  const part2 = sets.filter((set) => set.part === 2);

  return (
    <>
      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">Raters are fixed</h2>
        <p className="text-sm text-(--muted)">
          This experiment has ended and its lesson is concluded, so no rater can be assigned or
          removed. {sets.length > 0 ? "Below is who rated it in the study, set by set." : null}
        </p>
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">
          H1 · {view.h1?.lesson_title ?? "Lesson"}
        </h2>
        {part1.length > 0 ? (
          <div className="space-y-3">
            {byRater(part1).map(([rater, rated]) => (
              <div key={rater} className="space-y-1.5">
                <p className="text-sm font-medium text-(--ink)">
                  {rater} · {rated.length} {rated.length === 1 ? "note" : "notes"}
                </p>
                <ul className="flex flex-wrap gap-1.5">
                  {rated
                    .map((set) => ({ set, label: names.get(set.note_id) ?? set.note_id }))
                    .sort((a, b) => a.label.localeCompare(b.label))
                    .map(({ set, label }) => (
                      <SetPill key={set.packet} set={set} label={label} />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <RaterChips raters={view.h1?.raters ?? []} />
        )}
      </section>

      <section className={SECTION_CLASS}>
        <h2 className="text-lg font-semibold text-(--ink)">H2 · Focal cases</h2>
        {view.h2.length === 0 ? (
          <p className="text-sm text-(--muted)">No learner notes were compared for this lesson.</p>
        ) : (
          <div className="space-y-3">
            {view.h2.map((slot) => {
              const rated = part2.filter((set) => set.learner_id === slot.student_id);
              return (
                <div key={slot.focal_case_id} className="border border-(--line-2) bg-(--bg) p-4">
                  <p className="font-medium text-(--ink)">
                    {slot.student_full_name ?? slot.student_id}
                    <span className="ml-2 text-xs uppercase tracking-wide text-(--muted)">
                      {slot.focal_case_type} · {slot.student_id}
                    </span>
                  </p>
                  <div className="mt-2">
                    {rated.length > 0 ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {rated.map((set) => (
                          <SetPill key={set.packet} set={set} label={set.rater_name} />
                        ))}
                      </ul>
                    ) : (
                      <RaterChips raters={slot.raters} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
