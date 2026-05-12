import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  downloadH1PacketWorksheet,
  getEvaluationPacket,
  listEvaluationPackets,
  saveEvaluationRating,
} from "../api";
import { EvaluationHypothesis, EvaluationRatingSaveRequest } from "../types";

/** Lists packet queue items for the active rater and hypothesis lane. */
export const useEvaluationQueue = (
  hypothesis: EvaluationHypothesis,
  raterId?: string
) =>
  useQuery({
    queryKey: ["evaluationQueue", hypothesis, raterId ?? "empty"],
    queryFn: () => listEvaluationPackets(hypothesis, raterId ?? ""),
    enabled: Boolean(raterId),
  });

/** Loads packet detail for one queue item. */
export const useEvaluationPacket = (
  hypothesis: EvaluationHypothesis,
  packetId?: string,
  raterId?: string
) =>
  useQuery({
    queryKey: ["evaluationPacket", hypothesis, packetId ?? "empty", raterId ?? "empty"],
    queryFn: () => getEvaluationPacket(hypothesis, packetId ?? "", raterId ?? ""),
    enabled: Boolean(packetId && raterId),
  });

/** Saves one H1 or H2 packet rating. */
export const useSaveEvaluationRating = (
  hypothesis: EvaluationHypothesis,
  packetId?: string,
  raterId?: string
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EvaluationRatingSaveRequest) =>
      saveEvaluationRating(hypothesis, packetId ?? "", raterId ?? "", payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["evaluationQueue", hypothesis, raterId ?? "empty"],
      });
      void queryClient.invalidateQueries({
        queryKey: ["evaluationPacket", hypothesis, packetId ?? "empty", raterId ?? "empty"],
      });
    },
  });
};

/** Downloads the H1 worksheet PDF and triggers a local browser save. */
export const useDownloadH1Worksheet = (packetId?: string, raterId?: string) =>
  useMutation({
    mutationFn: async () => downloadH1PacketWorksheet(packetId ?? "", raterId ?? ""),
    onSuccess: ({ blob, filename }) => {
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(objectUrl);
    },
  });
