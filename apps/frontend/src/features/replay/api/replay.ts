import { apiFetch } from "@/shared/api/client";

import { ReplayEvent, ReplaySession } from "../types";

/** List recorded generation sessions (grouped by correlation_id), newest first. */
export const listReplaySessions = (limit = 100): Promise<ReplaySession[]> =>
  apiFetch<ReplaySession[]>(`/replay/sessions?limit=${limit}`);

/** Fetch one session's recorded LM calls in replay order (seq ascending). */
export const listReplayEvents = (correlationId: string): Promise<ReplayEvent[]> =>
  apiFetch<ReplayEvent[]>(
    `/replay/events?correlation_id=${encodeURIComponent(correlationId)}`
  );
