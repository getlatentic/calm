import type { LaunchRelayStatus } from "../api";

/** How the relay reads right now, and how alarming that is. */
export type RelayLiveness = {
  state: "healthy" | "stalled" | "failing" | "never-run";
  headline: string;
  detail: string;
  tone: "ok" | "warn" | "danger";
};

/**
 * A pass takes ten seconds, so a minute without one is the timer, not a slow tick.
 */
const STALE_AFTER_MS = 60_000;

/**
 * Read the three relay signals into one verdict.
 *
 * "Nothing is being dispatched" has two causes an operator must tell apart: a stale success
 * with no error means the timer stopped — nothing ran, so nothing failed — while a fresh
 * error means the relay is running and failing.
 */
export function readRelayLiveness(relay: LaunchRelayStatus, now: number): RelayLiveness {
  const waiting = describeWaiting(relay.oldest_pending_age_seconds);

  if (relay.last_error_at !== null) {
    return {
      state: "failing",
      headline: `Failing since ${formatAge(now - Date.parse(relay.last_error_at))} ago`,
      detail: `The timer is running and the pass is erroring. ${waiting}`,
      tone: "danger",
    };
  }

  if (relay.last_success_at === null) {
    return {
      state: "never-run",
      headline: "No pass has ever completed",
      detail: `ptt-relay.timer is not installed or has never fired. ${waiting}`,
      tone: "danger",
    };
  }

  const since = now - Date.parse(relay.last_success_at);
  if (since > STALE_AFTER_MS) {
    return {
      state: "stalled",
      headline: `Last pass ${formatAge(since)} ago`,
      detail: `Nothing ran, so nothing failed — check ptt-relay.timer. ${waiting}`,
      tone: "danger",
    };
  }

  return {
    state: "healthy",
    headline: `Last pass ${formatAge(since)} ago`,
    detail: waiting,
    tone: relay.oldest_pending_age_seconds === null ? "ok" : "warn",
  };
}

/** What the oldest undispatched launch says about the backlog. */
function describeWaiting(oldestPendingAgeSeconds: number | null): string {
  if (oldestPendingAgeSeconds === null) return "Nothing is waiting to be dispatched.";
  return `Oldest launch waiting ${formatAge(oldestPendingAgeSeconds * 1000)}.`;
}

/** Coarse, because the distinction that matters is seconds versus hours. */
function formatAge(milliseconds: number): string {
  const seconds = Math.max(Math.round(milliseconds / 1000), 0);
  if (seconds < 90) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 90) return `${minutes}m`;
  return `${Math.round(minutes / 60)}h`;
}
