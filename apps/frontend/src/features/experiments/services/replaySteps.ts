/**
 * Builds the ordered narrative steps for the experiment replay walkthrough.
 *
 * Turns the research-results payload into a guided story a presenter can step
 * through: the question -> H1 base-pack conditions (C0->C3) -> the focal learners
 * and their bands -> H2 personalisation (P0 vs P1) -> reproducibility. Pure data.
 */

import type {
  ConditionScoreSeries,
  ExperimentResults,
  ReplayRecord,
} from "@/features/experiments/lib/results";

/** One slide in the replay walkthrough. */
export type ReplayStep = {
  key: string;
  eyebrow: string;
  title: string;
  narration: string;
  /** Optional condition series to chart on this step. */
  series?: ConditionScoreSeries[];
  seriesMax?: number;
  /** Optional learner-band rows (objective bands per focal learner). */
  learnerBands?: { learner: string; bands: string }[];
  /** Optional provenance rows (the reproducible replay). */
  provenance?: ReplayRecord[];
};

function _meanLabel(series: ConditionScoreSeries[], code: string): string {
  const entry = series.find((s) => s.condition_code === code);
  return entry?.mean_overall != null ? entry.mean_overall.toFixed(2) : "—";
}

function _learnerBands(replay: ReplayRecord[]): { learner: string; bands: string }[] {
  const byLearner = new Map<string, ReplayRecord[]>();
  for (const record of replay) {
    if (record.hypothesis !== "H2" || !record.learner_id) {
      continue;
    }
    const list = byLearner.get(record.learner_id) ?? [];
    list.push(record);
    byLearner.set(record.learner_id, list);
  }
  return Array.from(byLearner.entries()).map(([learner, records]) => ({
    learner,
    bands: records.some((r) => r.validation_result) ? "personalised (P1) + base (P0)" : "base only",
  }));
}

/** Build the ordered walkthrough steps from a results payload. */
export function buildReplaySteps(results: ExperimentResults): ReplayStep[] {
  const steps: ReplayStep[] = [
    {
      key: "question",
      eyebrow: "The study",
      title: "Can a teacher-confirmed lesson plan drive curriculum-aligned, personalised review packs?",
      narration:
        `Experiment ${results.experiment_code ?? results.experiment_id}: ` +
        `${results.condition_run_count} condition runs across ${results.execution_count} ` +
        `executions, ${results.packet_count} blinded packets, ${results.rating_count} rater scores. ` +
        "We replay it in five steps.",
    },
    {
      key: "h1",
      eyebrow: "Step 1 · H1",
      title: "Does adding structure, grounding, and validation improve curriculum alignment?",
      narration:
        "Four base packs are generated from the same lesson under progressively richer " +
        "conditions: C0 objectives-only, C1 + lesson plan, C2 + textbook grounding, " +
        `C3 + validation. Mean rater alignment — C0 ${_meanLabel(results.h1.series, "C0")} ` +
        `→ C3 ${_meanLabel(results.h1.series, "C3")} (out of 5).`,
      series: results.h1.series,
      seriesMax: 5,
    },
    {
      key: "learners",
      eyebrow: "Step 2 · Learners",
      title: "Each focal learner takes a graded check, producing an objective-indexed state.",
      narration:
        "The assessment grades into per-objective mastery bands (remediate / reinforce / " +
        "extend). Those bands are the only thing that differs between P0 and P1.",
      learnerBands: _learnerBands(results.replay),
    },
    {
      key: "h2",
      eyebrow: "Step 3 · H2",
      title: "Does objective-indexed personalisation fit the learner better than the base pack?",
      narration:
        "P0 reuses the approved base pack unchanged; P1 personalises each section to the " +
        `learner's bands while preserving the objectives. Mean suitability — P0 ` +
        `${_meanLabel(results.h2.series, "P0")} vs P1 ${_meanLabel(results.h2.series, "P1")} (out of 4).`,
      series: results.h2.series,
      seriesMax: 4,
    },
    {
      key: "reproducibility",
      eyebrow: "Step 4 · Reproducibility",
      title: "Every run is replayable: condition profile, model, and validation are recorded.",
      narration:
        "Each condition run stores its exact executable profile and the model / prompt / " +
        "corpus versions, so C0–C3 and P0/P1 are real differences, not labels.",
      provenance: results.replay.slice(0, 8),
    },
  ];
  return steps;
}
