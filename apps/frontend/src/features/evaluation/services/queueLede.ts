import type { WorkQueuePage } from "../types";

type QueueCounts = Pick<WorkQueuePage, "to_rate" | "total"> | undefined;

const LANDING_FALLBACK = "Everything assigned to you, in one queue. Your ratings stay anonymous.";

export function landingLede(data: QueueCounts): string {
  if (!data) {
    return LANDING_FALLBACK;
  }
  const completed = data.total - data.to_rate;
  return `${completed} of ${data.total} completed. Each takes about 5–10 minutes; your ratings stay anonymous.`;
}

export function queueLede(data: QueueCounts): string | undefined {
  return data ? `${data.to_rate} of ${data.total} still to rate.` : undefined;
}
