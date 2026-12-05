import type { SessionState } from "@calm/attention";

/** The tour's two tips: the panel once focus support is on, then the first check-in. */
export type TourStep = "checkin" | "panel";

export type TourProgress = {
  chatOpen: boolean;
  dismissed: ReadonlySet<TourStep>;
  guided: boolean;
};

/**
 * Which tip the guided tour shows now, if any. Each shows once: the panel while focus support
 * runs, and the check-in while one waits and the chat is still closed.
 */
export function tourStep(state: SessionState, { guided, dismissed, chatOpen }: TourProgress): null | TourStep {
  if (!guided || state.phase !== "active") {
    return null;
  }
  if (state.overlay?.kind === "checkin") {
    return dismissed.has("checkin") || chatOpen ? null : "checkin";
  }
  if (state.overlay === null && state.sensor.consent === "granted" && !dismissed.has("panel")) {
    return "panel";
  }
  return null;
}
