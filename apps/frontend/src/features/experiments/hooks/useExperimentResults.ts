import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { endExperiment, getExperimentRatings } from "../lib/api";

/** Fetches rater-rating progress for a study (research results dashboard). */
export const useExperimentRatings = (experimentId: string | null) =>
  useQuery({
    queryKey: ["experimentRatings", experimentId ?? "empty"],
    queryFn: () => getExperimentRatings(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });

/** Ends a study and refreshes the experiment detail cache. */
export const useEndExperiment = (experimentId: string | null) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => {
      if (!experimentId) {
        throw new Error("experiment_not_selected");
      }
      return endExperiment(experimentId);
    },
    onSuccess: () => {
      if (experimentId) {
        void queryClient.invalidateQueries({ queryKey: ["experiment", experimentId] });
      }
    },
  });
};
