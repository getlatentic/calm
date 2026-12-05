import type { ComparePackManifest } from "@calm/react";

import type { CompareBandPack, CompareConditionPack, ExperimentConditionRun, ExperimentFocalCase } from "./experiments";

export type ManifestOf = (artefactId: null | string | undefined) => ComparePackManifest | null;

const H1_ORDER = ["C0", "C1", "C2", "C3"];
const BAND_ORDER = ["remediate", "reinforce", "extend", "mixed_or_misconception"];

/** The packs the runs produced, each once. */
export function artefactIdsOf(runs: readonly ExperimentConditionRun[]): string[] {
  const ids = runs.flatMap((run) => (run.artefact_id ? [run.artefact_id] : []));
  return [...new Set(ids)];
}

/** H1's conditions C0 to C3 in order, each with its rendered pack when it could be read. */
export function h1Packs(runs: readonly ExperimentConditionRun[], manifestOf: ManifestOf): CompareConditionPack[] {
  const position = (run: ExperimentConditionRun) => H1_ORDER.indexOf(run.condition_code);
  return runs
    .filter((run) => position(run) >= 0)
    .toSorted((a, b) => position(a) - position(b))
    .map((run) => ({
      condition_code: run.condition_code,
      artefact_id: run.artefact_id ?? null,
      manifest: manifestOf(run.artefact_id),
    }));
}

type LearnerPacks = { p0?: null | string; p1?: null | string };

function packsByLearner(runs: readonly ExperimentConditionRun[]): Map<string, LearnerPacks> {
  const byLearner = new Map<string, LearnerPacks>();
  runs.forEach((run) => {
    const learnerId = run.learner_id;
    if (!learnerId) {
      return;
    }
    const entry = byLearner.get(learnerId) ?? {};
    if (run.condition_code === "P0") {
      entry.p0 = run.artefact_id;
    }
    if (run.condition_code === "P1") {
      entry.p1 = run.artefact_id;
    }
    byLearner.set(learnerId, entry);
  });
  return byLearner;
}

/** H2's learners in band order, each with the shared base (P0) and the personalised (P1) pack. */
export function h2Bands(
  runs: readonly ExperimentConditionRun[],
  focalCases: readonly ExperimentFocalCase[],
  manifestOf: ManifestOf,
): CompareBandPack[] {
  const bandByLearner = new Map(focalCases.map((focalCase) => [focalCase.learner_id, focalCase.focal_type]));
  return [...packsByLearner(runs)]
    .map(([learnerId, entry]) => ({
      band: bandByLearner.get(learnerId) ?? "unknown",
      learner_id: learnerId,
      base: manifestOf(entry.p0),
      personalised: manifestOf(entry.p1),
    }))
    .toSorted((a, b) => BAND_ORDER.indexOf(a.band) - BAND_ORDER.indexOf(b.band));
}
