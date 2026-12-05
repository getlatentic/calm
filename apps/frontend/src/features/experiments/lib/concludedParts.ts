import type { ConcludedRecord } from "./concludedRecord";

export type Count = { unit: string; value: number; };

type RatingsTally = undefined | { judgements: number; scores: number; };

export type ConcludedParts = {
  classNotes: {
    detail: string;
    notes: Count;
    ratings: Count | null;
    showResults: boolean;
  };
  learnerNotes: {
    detail: string;
    hasLearners: boolean;
    notes: Count;
    ratings: Count | null;
    showResults: boolean;
  };
};

/** What each part of a concluded record shows: its notes, the ratings they received, and where to read them. */
export function concludedParts(record: ConcludedRecord, tally: RatingsTally): ConcludedParts {
  const hasLearners = record.learners > 0;
  const drawsNote = record.draws > 1 ? ` × ${record.draws} draws` : "";
  const showResults = Boolean(tally);
  return {
    classNotes: {
      notes: { value: record.classNotes, unit: "notes" },
      ratings: tally ? { value: tally.scores, unit: "scores" } : null,
      detail: `${record.conditions.join(", ")}${drawsNote}`,
      showResults,
    },
    learnerNotes: {
      notes: { value: record.learnerNotes, unit: "notes" },
      ratings: tally && hasLearners ? { value: tally.judgements, unit: "comparisons" } : null,
      detail: hasLearners ? `P0 and P1 for ${record.learners} learners` : "Not in the study's Part 2",
      hasLearners,
      showResults,
    },
  };
}
