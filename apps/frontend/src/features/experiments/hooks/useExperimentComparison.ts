import type { ComparePackManifest } from "@calm/react";

import { useQuery } from "@tanstack/react-query";

import { getExperiment, getExperimentNote } from "../lib/api";
import { artefactIdsOf, h1Packs, h2Bands } from "../lib/comparisonPacks";
import { ExperimentComparison } from "../lib/experiments";

/** The packs that could be read, by id; a missing pack just renders as unavailable. */
async function readManifests(experimentId: string, artefactIds: string[]): Promise<Map<string, ComparePackManifest>> {
  const read = await Promise.all(
    artefactIds.map(async (id) => {
      try {
        return [id, await getExperimentNote(experimentId, id)] as const;
      } catch {
        return null;
      }
    })
  );
  return new Map(read.filter((entry) => entry !== null));
}

/**
 * Assembles the condition comparison for a lesson: the H1 base-pack ablation
 * (C0–C4) and the H2 personalisation per learner band (shared base vs P1), each
 * resolved to its rendered study-pack manifest. Reads the latest H1 + H2 executions
 * and fetches every referenced pack so the view renders real content, not logs.
 */
export function useExperimentComparison(experimentId: null | string) {
  return useQuery({
    queryKey: ["experimentComparison", experimentId ?? "empty"],
    enabled: Boolean(experimentId),
    queryFn: async (): Promise<ExperimentComparison> => {
      const id = experimentId ?? "";
      const detail = await getExperiment(id);
      const executions = detail.executions ?? [];
      const h1 = executions.find((execution) => execution.hypothesis === "H1");
      const h2 = executions.find((execution) => execution.hypothesis === "H2");
      const h1Runs = h1?.condition_runs ?? [];
      const h2Runs = h2?.condition_runs ?? [];

      const manifests = await readManifests(id, artefactIdsOf([...h1Runs, ...h2Runs]));
      const manifestOf = (artefactId: null | string | undefined) =>
        (artefactId && manifests.get(artefactId)) || null;

      return {
        experiment_id: id,
        h1: h1Packs(h1Runs, manifestOf),
        h2_bands: h2Bands(h2Runs, h2?.focal_cases ?? [], manifestOf),
      };
    },
  });
}
