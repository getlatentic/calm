import type { ComparePackManifest } from "@calm/react";

import { useMemo, useState } from "react";

import { useExperimentComparison } from "../hooks/useExperimentComparison";
import { bandLabel } from "./compareLabels";

/** Which two H1 conditions, and which learner's P0 against P1, the comparison shows. */
export function useExperimentCompare(experimentId: string) {
  const { data, isLoading, isError } = useExperimentComparison(experimentId);

  const h1Map = useMemo(() => {
    const map: Record<string, ComparePackManifest | null> = {};
    (data?.h1 ?? []).forEach((condition) => {
      map[condition.condition_code] = condition.manifest;
    });
    return map;
  }, [data]);
  const h1Codes = useMemo(() => (data?.h1 ?? []).map((c) => c.condition_code), [data]);

  const [h1Left, setH1Left] = useState("C0");
  const [h1Right, setH1Right] = useState("C3");
  const [bandLearner, setBandLearner] = useState<null | string>(null);

  const activeBand =
    (data?.h2_bands ?? []).find((band) => band.learner_id === bandLearner) ?? data?.h2_bands.at(0);

  const bandOptions = [...(data?.h2_bands ?? [])]
    .sort((a, b) => a.learner_id.localeCompare(b.learner_id))
    .map((band) => ({
      value: band.learner_id,
      label: `${band.learner_id} · ${bandLabel(band.band)}`,
    }));

  return {
    loaded: Boolean(data),
    isLoading,
    isError,
    h1Codes,
    h1Left,
    h1Right,
    chooseH1Left: setH1Left,
    chooseH1Right: setH1Right,
    leftManifest: h1Map[h1Left] ?? null,
    rightManifest: h1Map[h1Right] ?? null,
    bandOptions,
    activeBand,
    chooseLearner: setBandLearner,
  };
}

export type ExperimentCompare = ReturnType<typeof useExperimentCompare>;
