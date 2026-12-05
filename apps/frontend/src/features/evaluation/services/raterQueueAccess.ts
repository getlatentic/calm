import type { RaterSession } from "../types";

export type RaterQueueAccess = "pending" | "signedIn" | "signedOut";

/** Whether a rater's queue may be drawn: wait for the sign-in check, then require a rater session. */
export function resolveRaterQueueAccess(isHydrated: boolean, session: null | RaterSession): RaterQueueAccess {
  if (!isHydrated) {
    return "pending";
  }
  return session ? "signedIn" : "signedOut";
}
