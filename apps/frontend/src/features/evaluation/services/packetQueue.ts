import type { EvaluationHypothesis, EvaluationPacketQueueItem } from "../types";

export const laneHref = (hypothesis: EvaluationHypothesis) =>
  `/research/rater/${hypothesis.toLowerCase()}`;

export const packetHref = (hypothesis: EvaluationHypothesis, packetId: string) =>
  `${laneHref(hypothesis)}/${packetId}`;

/** Where one packet stands in the rater's queue. */
export type QueuePosition = {
  completedCount: number;
  /** The first other packet still without a rating. */
  nextPacketId: null | string;
  /** One-based place of the packet in the queue; null when the queue does not hold it. */
  packetPosition: null | number;
  queueLength: number;
  remainingCount: number;
};

/**
 * `hasSavedRating` is true once the open packet carries a rating the queue has not caught up with
 * yet, so the packet counts as done before the queue refetches.
 */
export function queuePosition(
  queue: EvaluationPacketQueueItem[],
  packetId: string,
  hasSavedRating: boolean
): QueuePosition {
  const index = queue.findIndex((packet) => packet.evaluation_packet_id === packetId);
  const queueSaysRated = index >= 0 && Boolean(queue[index].rating);
  const ratedInQueue = queue.filter((packet) => Boolean(packet.rating)).length;
  const completedCount = hasSavedRating && !queueSaysRated ? ratedInQueue + 1 : ratedInQueue;
  const next = queue.find((packet) => packet.evaluation_packet_id !== packetId && !packet.rating);
  return {
    packetPosition: index >= 0 ? index + 1 : null,
    queueLength: queue.length,
    completedCount,
    remainingCount: Math.max(queue.length - completedCount, 0),
    nextPacketId: next?.evaluation_packet_id ?? null,
  };
}
