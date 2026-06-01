import { apiFetch, apiFetchBlob } from "@/shared/api/client";

import {
  EvaluationHypothesis,
  EvaluationPacketDetail,
  EvaluationPacketQueueItem,
  EvaluationRating,
  EvaluationRatingSaveRequest,
  RaterSession,
} from "./types";

const lane = (hypothesis: EvaluationHypothesis) => hypothesis.toLowerCase();

/** Creates or restores a named rater session. */
export const createRaterSession = async (displayName: string) =>
  apiFetch<RaterSession>("/evaluation/raters/session", {
    method: "POST",
    body: JSON.stringify({ display_name: displayName }),
  });

/** Lists packets awaiting review for a hypothesis lane. */
export const listEvaluationPackets = async (
  hypothesis: EvaluationHypothesis,
  raterId: string
) =>
  apiFetch<EvaluationPacketQueueItem[]>(
    `/evaluation/${lane(hypothesis)}/packets?rater_id=${raterId}`
  );

/** Loads a single packet detail for the current rater. */
export const getEvaluationPacket = async (
  hypothesis: EvaluationHypothesis,
  packetId: string,
  raterId: string
) =>
  apiFetch<EvaluationPacketDetail>(
    `/evaluation/${lane(hypothesis)}/packets/${packetId}?rater_id=${raterId}`
  );

/** Saves or updates one packet rating. */
export const saveEvaluationRating = async (
  hypothesis: EvaluationHypothesis,
  packetId: string,
  raterId: string,
  payload: EvaluationRatingSaveRequest
) =>
  apiFetch<EvaluationRating>(
    `/evaluation/${lane(hypothesis)}/packets/${packetId}/ratings/${raterId}`,
    {
      method: "PUT",
      body: JSON.stringify(payload),
    }
  );

const filenameFromDisposition = (headerValue: string | null, fallback: string) => {
  if (!headerValue) {
    return fallback;
  }
  const match = /filename=\"?([^"]+)\"?/i.exec(headerValue);
  return match?.[1] ?? fallback;
};

/** Downloads one worksheet PDF (H1 or H2 lane) for offline expert rating. */
export const downloadPacketWorksheet = async (
  hypothesis: EvaluationHypothesis,
  packetId: string,
  raterId: string
) => {
  const { blob, response } = await apiFetchBlob(
    `/evaluation/${lane(hypothesis)}/packets/${packetId}/worksheet.pdf?rater_id=${raterId}`
  );
  return {
    blob,
    filename: filenameFromDisposition(
      response.headers.get("Content-Disposition"),
      `${packetId}-worksheet.pdf`
    ),
  };
};

/** Downloads one H1 worksheet PDF for offline expert rating. */
export const downloadH1PacketWorksheet = async (packetId: string, raterId: string) =>
  downloadPacketWorksheet("H1", packetId, raterId);
