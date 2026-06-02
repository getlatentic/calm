/** A group of recorded LM calls that can be replayed together (one correlation_id). */
export type ReplaySession = {
  correlation_id: string | null;
  event_count: number;
  kinds: string[];
  started_at: string | null;
  ended_at: string | null;
  total_duration_ms: number;
};

/** One recorded LM call, with the request/response captured for replay. */
export type ReplayEvent = {
  id: string;
  seq: number;
  kind: string;
  model: string;
  correlation_id: string | null;
  context: Record<string, unknown>;
  request: Record<string, unknown>;
  response: Record<string, unknown>;
  duration_ms: number | null;
  token_usage: Record<string, unknown> | null;
  created_at: string;
};

/** Playback speed multipliers offered by the player. */
export type ReplaySpeed = 1 | 2 | 4;
