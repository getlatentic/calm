import { EvaluationPacketQueueItem, SourceAuditQueueItem } from "../types";

/** One queue entry reduced to "is it done?" + where it lives. */
export type LaneEntry = { id: string; done: boolean };

/** Reviewer progress for a single rating lane. */
export type LaneProgress = {
  total: number;
  done: number;
  remaining: number;
  /** Completion percentage (0-100), 0 when the lane is empty. */
  pct: number;
  /** Href of the next unrated item, or null when none remain. */
  nextHref: string | null;
  /** True when there is work and all of it is finished. */
  allDone: boolean;
  /** True when nothing has been assigned to this lane. */
  empty: boolean;
};

/** Reduces H1/H2 packet queue items to lane entries (rated = has a rating). */
export const packetEntries = (items: EvaluationPacketQueueItem[]): LaneEntry[] =>
  items.map((item) => ({
    id: item.evaluation_packet_id,
    done: Boolean(item.rating),
  }));

/** Reduces source-audit queue items to lane entries. */
export const auditEntries = (items: SourceAuditQueueItem[]): LaneEntry[] =>
  items.map((item) => ({ id: item.audit_item_id, done: item.rated }));

/**
 * Summarises a lane's entries into review progress + the next-item href.
 *
 * `basePath` is the lane's route root (e.g. `/research/rater/h1`); the next unrated
 * entry's id is appended to build a deep link the "Continue" action can use.
 */
export const summarizeLane = (entries: LaneEntry[], basePath: string): LaneProgress => {
  const total = entries.length;
  const done = entries.filter((entry) => entry.done).length;
  const remaining = total - done;
  const next = entries.find((entry) => !entry.done);
  return {
    total,
    done,
    remaining,
    pct: total === 0 ? 0 : Math.round((done / total) * 100),
    nextHref: next ? `${basePath}/${next.id}` : null,
    allDone: total > 0 && remaining === 0,
    empty: total === 0,
  };
};
