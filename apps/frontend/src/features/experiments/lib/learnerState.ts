/**
 * A focal learner's state per objective, from the snapshot an H2 execution kept.
 *
 * The app keeps the learner state it built (`objective_states`, one entry per objective).
 * An imported study keeps what its generator read: a map from objective id to that
 * objective's state. Both are read here, so a snapshot is never shown as raw JSON.
 */

export type ObjectiveStateRow = {
  band: null | string;
  mastery: null | string;
  misconception: null | string;
  objectiveId: string;
};

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const text = (value: unknown): null | string => (typeof value === "string" && value.trim() ? value : null);

const idText = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

function misconception(value: unknown): null | string {
  if (isObject(value)) {
    return text(value.description) ?? text(value.code);
  }
  return text(value);
}

function fromAppState(state: Json): ObjectiveStateRow {
  const correct = state.questions_correct;
  const total = state.questions_total;
  const mastery = typeof correct === "number" && typeof total === "number" ? `${correct} of ${total} correct` : null;
  return {
    objectiveId: idText(state.lesson_objective_id),
    band: text(state.band),
    mastery,
    misconception: text(state.misconception_description) ?? text(state.misconception_code),
  };
}

function fromStudyState(objectiveId: string, state: Json): ObjectiveStateRow {
  return {
    objectiveId: text(state.lesson_objective_id) ?? objectiveId,
    band: text(state.mastery_band),
    mastery: text(state.mastery),
    misconception: misconception(state.misconception),
  };
}

export function objectiveStates(snapshot: unknown): ObjectiveStateRow[] {
  if (!isObject(snapshot)) {
    return [];
  }
  if (Array.isArray(snapshot.objective_states)) {
    return snapshot.objective_states.filter(isObject).map(fromAppState);
  }
  return Object.entries(snapshot)
    .filter((entry): entry is [string, Json] => isObject(entry[1]))
    .map(([objectiveId, state]) => fromStudyState(objectiveId, state));
}

const NO_VALUE = "—";

export type LearnerStateTableRow = {
  band: string;
  evidence: string;
  misconception: null | string;
  objective: string;
  objectiveId: string;
};

/** The table's rows: each objective by its text (else its id), with a dash where nothing was kept. */
export function learnerStateTableRows(
  states: readonly ObjectiveStateRow[],
  objectives: readonly { id: string; text: string }[],
): LearnerStateTableRow[] {
  const objectiveText = new Map(objectives.map((objective) => [objective.id, objective.text]));
  return states.map((state) => ({
    objectiveId: state.objectiveId,
    objective: objectiveText.get(state.objectiveId) ?? state.objectiveId,
    band: state.band ?? NO_VALUE,
    evidence: state.mastery ?? NO_VALUE,
    misconception: state.misconception,
  }));
}
