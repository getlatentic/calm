import { useMutation, useQuery } from "@tanstack/react-query";

import {
  type ClassworkItemPayload,
  createExperimentManualClasswork,
  deriveMisconceptions,
  type DeriveMisconceptionsItem,
  fetchClassworkContext,
  fetchClassworkCoverage,
} from "../api/manualClasswork";

/** The objectives + knowledge components + already-entered items the form needs. */
export function useClassworkContext(planVersionId: string) {
  return useQuery({
    queryKey: ["classworkContext", planVersionId],
    queryFn: () => fetchClassworkContext(planVersionId),
    enabled: Boolean(planVersionId),
  });
}

export function useClassworkCoverage(planVersionId: string, enabled = true) {
  return useQuery({
    queryKey: ["classworkCoverage", planVersionId],
    queryFn: () => fetchClassworkCoverage(planVersionId),
    enabled: enabled && Boolean(planVersionId),
  });
}

export function useCreateExperimentManualClasswork() {
  return useMutation({
    mutationFn: (input: { experimentId: string; items: ClassworkItemPayload[] }) =>
      createExperimentManualClasswork(input.experimentId, input.items),
  });
}

export function useDeriveMisconceptions() {
  return useMutation({
    mutationFn: (input: { items: DeriveMisconceptionsItem[]; planVersionId: string; }) =>
      deriveMisconceptions(input.planVersionId, input.items),
  });
}
