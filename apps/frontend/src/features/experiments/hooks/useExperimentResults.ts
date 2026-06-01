import { useQuery } from "@tanstack/react-query";

import { fetchExperimentResults } from "../lib/results";

/** Loads the research-view results (per-condition scores + replay) for an experiment. */
export const useExperimentResults = (experimentId?: string) =>
  useQuery({
    queryKey: ["experimentResults", experimentId ?? "empty"],
    queryFn: () => fetchExperimentResults(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });
