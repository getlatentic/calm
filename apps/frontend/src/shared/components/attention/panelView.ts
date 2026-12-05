import type { SessionState } from "@calm/attention";

function activeStatus(sensor: SessionState["sensor"]): string {
  if (sensor.kind === "replay") {
    return "On · Recorded gaze, not your camera";
  }
  if (sensor.kind !== "camera") {
    return "On · No camera";
  }
  return sensor.consent === "paused" ? "On · Camera paused" : "On · Camera on";
}

function statusOf(state: SessionState): string {
  if (state.phase === "active") {
    return activeStatus(state.sensor);
  }
  if (state.phase === "review") {
    return "This session has ended.";
  }
  return "Optional. Helps you notice when your attention drifts.";
}

/** What the support panel shows and offers for a session state. */
export function panelView(state: SessionState) {
  const active = state.phase === "active";
  const paused = state.sensor.consent === "paused";
  const onCamera = state.sensor.kind === "camera";
  return {
    active,
    paused,
    glyph: active && onCamera && !paused ? ("camera" as const) : ("sprout" as const),
    status: statusOf(state),
    showSetup: state.phase === "idle" || state.phase === "setup",
    showPause: active && onCamera,
    showFinish: active,
    showReview: state.phase === "review",
  };
}
