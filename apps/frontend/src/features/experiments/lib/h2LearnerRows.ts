import type { ExperimentConditionRun, ExperimentFocalCase } from "./experiments";

import { objectiveStates } from "./learnerState";

export type H2LearnerRow = {
  bands: null | string;
  /** Both notes are made and readable, so the two can be compared. */
  canCompare: boolean;
  /** What heads the row: the name when known, else the id. */
  displayName: string;
  focalCaseId: string;
  focalType: string;
  learnerId: string;
  /** The learner's name when known; the id is then shown beside it. */
  learnerName: null | string;
  /** Each note not yet made with where it stands, e.g. "P1 running"; empty when both are read-ready. */
  unmade: string[];
  /** The unmade notes as one line. */
  unmadeLabel: string;
};

const NOTE_CODES = ["P0", "P1"];

const madeAndReadable = (run: ExperimentConditionRun | undefined): boolean =>
  Boolean(run?.artefact_id && /succeed|complete|done/i.test(run.status));

/** A learner's bands by objective, when they say more than the case does. */
function objectiveBands(focalCase: ExperimentFocalCase): null | string {
  const bands = objectiveStates(focalCase.learner_state_snapshot).map((state) => state.band ?? "—");
  return bands.some((band) => band !== focalCase.focal_type) ? bands.join(" · ") : null;
}

function unmadeNotes(learnerId: string, runs: readonly ExperimentConditionRun[]): string[] {
  return NOTE_CODES.flatMap((code) => {
    const run = runs.find((each) => each.learner_id === learnerId && each.condition_code === code);
    return madeAndReadable(run) ? [] : [`${code} ${run?.status ?? "not started"}`];
  });
}

/** One row per focal learner, in learner-id order. */
export function h2LearnerRows(
  focalCases: readonly ExperimentFocalCase[],
  runs: readonly ExperimentConditionRun[],
): H2LearnerRow[] {
  return [...focalCases]
    .sort((a, b) => a.learner_id.localeCompare(b.learner_id))
    .map((focalCase) => {
      const unmade = unmadeNotes(focalCase.learner_id, runs);
      const learnerName = focalCase.learner_name ?? null;
      return {
        focalCaseId: focalCase.focal_case_id,
        learnerId: focalCase.learner_id,
        learnerName,
        displayName: learnerName ?? focalCase.learner_id,
        focalType: focalCase.focal_type,
        bands: objectiveBands(focalCase),
        unmade,
        canCompare: unmade.length === 0,
        unmadeLabel: unmade.join(" · "),
      };
    });
}
