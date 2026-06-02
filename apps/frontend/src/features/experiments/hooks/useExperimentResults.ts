import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  endExperiment,
  getExperimentRatings,
  getExperimentStatistics,
  triggerSyntheticRate,
  triggerSyntheticStudents,
} from "../lib/api";

/** Fetches rater-rating progress for a study (research results dashboard). */
export const useExperimentRatings = (experimentId: string | null) =>
  useQuery({
    queryKey: ["experimentRatings", experimentId ?? "empty"],
    queryFn: () => getExperimentRatings(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });

/** Fetches H1/H2 hypothesis tests + inter-rater reliability for a study. */
export const useExperimentStatistics = (experimentId: string | null) =>
  useQuery({
    queryKey: ["experimentStatistics", experimentId ?? "empty"],
    queryFn: () => getExperimentStatistics(experimentId ?? ""),
    enabled: Boolean(experimentId),
  });

/** Queues synthetic students to answer the diagnostic (browser-triggered). */
export const useSyntheticStudents = (experimentId: string | null) =>
  useMutation({
    mutationFn: (n: number) => {
      if (!experimentId) throw new Error("experiment_not_selected");
      return triggerSyntheticStudents(experimentId, n);
    },
  });

/** Queues synthetic expert-teacher raters to score the experiment (browser-triggered). */
export const useSyntheticRate = (experimentId: string | null) =>
  useMutation({
    mutationFn: () => {
      if (!experimentId) throw new Error("experiment_not_selected");
      return triggerSyntheticRate(experimentId);
    },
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
