import { type GazeSlot, type SessionState, TRAIL_SPAN_MS } from "@calm/attention";

export type GazeLook = { dot: string; label: string };

type PauseControl = { camera: boolean; label: string; paused: boolean };

export type GazeControls = { canStop: boolean; dataLabel: string; pause: null | PauseControl };

export type TrailView = {
  awaySeconds: number;
  colours: readonly string[];
  dimmed: boolean;
  note: string;
  onLessonSeconds: number;
  span: number;
  unsureSeconds: number;
};

export type GazePanelView = {
  checkinCue: boolean;
  controls: GazeControls | null;
  look: GazeLook;
  offNotice: boolean;
  source: null | string;
  trail: null | TrailView;
};

/** Green is on the lesson, amber is looking away, grey is not sure. */
export const SLOT_COLOUR: Record<GazeSlot, string> = {
  on: "bg-success",
  away: "bg-warning",
  noface: "bg-warning",
  unknown: "bg-line-2",
  neutral: "bg-surface",
  none: "bg-surface",
};

/** What the panel says gaze is doing now. A check-in on screen pauses counting. */
export function lookOf(state: SessionState, last: GazeSlot | undefined): GazeLook {
  if (state.phase === "review") {
    return { label: "Focus support stopped", dot: "bg-faint" };
  }
  if (state.phase !== "active") {
    return { label: "Focus support off", dot: "bg-faint" };
  }
  if (state.sensor.consent === "paused") {
    return { label: "Focus support paused", dot: "bg-faint" };
  }
  if (state.overlay !== null) {
    return { label: "Paused during the check-in", dot: "bg-faint" };
  }
  if (last === "away") {
    return { label: "Looking away from the lesson", dot: "bg-warning" };
  }
  if (last === "noface") {
    return { label: "No face in view", dot: "bg-warning" };
  }
  if (last === "on") {
    return { label: "Looking at the lesson", dot: "bg-success" };
  }
  if (last === "neutral") {
    return { label: "Looking at the chat", dot: "bg-faint" };
  }
  return { label: "Not sure where you’re looking", dot: "bg-faint" };
}

export function sourceOf(state: SessionState): null | string {
  if (state.phase !== "active") {
    return null;
  }
  const paused = state.sensor.consent === "paused";
  if (state.sensor.kind === "replay") {
    return paused ? "Recorded gaze · paused" : "Recorded gaze";
  }
  if (state.sensor.kind === "camera") {
    return paused ? "Camera off while paused" : "Camera on";
  }
  return null;
}

export function pauseLabel(camera: boolean, paused: boolean): string {
  if (camera) {
    return paused ? "Resume camera" : "Pause camera";
  }
  return paused ? "Resume" : "Pause";
}

function controlsOf(state: SessionState, unseen: number): GazeControls | null {
  if (state.phase === "idle") {
    return null;
  }
  const paused = state.sensor.consent === "paused";
  const sensing = state.phase === "active" && (state.sensor.consent === "granted" || paused);
  const camera = state.sensor.kind === "camera";
  return {
    pause: sensing ? { paused, camera, label: pauseLabel(camera, paused) } : null,
    canStop: state.phase === "active",
    dataLabel: unseen > 0 ? `Session data · ${unseen} new ›` : "Session data ›",
  };
}

function trailOf(trail: readonly GazeSlot[], counting: boolean, dwellMs: number): TrailView {
  const span = Math.round(TRAIL_SPAN_MS / 1000);
  const seconds = (...kinds: GazeSlot[]) =>
    Math.round((trail.filter((slot) => kinds.includes(slot)).length * span) / trail.length);
  return {
    colours: trail.map((slot) => SLOT_COLOUR[slot]),
    dimmed: !counting,
    span,
    onLessonSeconds: seconds("on"),
    awaySeconds: seconds("away", "noface"),
    unsureSeconds: seconds("unknown"),
    note: counting
      ? `Check-in offered after about ${Math.round(dwellMs / 1000)} s looking away.`
      : "Not counted while you answer.",
  };
}

export function gazePanelView(state: SessionState, unseen: number, dwellMs: number): GazePanelView {
  const { trail } = state;
  const active = state.phase === "active";
  const counting = state.overlay === null && state.sensor.consent === "granted";
  return {
    look: lookOf(state, trail?.at(-1)),
    source: sourceOf(state),
    offNotice: state.phase === "idle",
    trail: trail !== null && active ? trailOf(trail, counting, dwellMs) : null,
    checkinCue: active && state.overlay !== null,
    controls: controlsOf(state, unseen),
  };
}
