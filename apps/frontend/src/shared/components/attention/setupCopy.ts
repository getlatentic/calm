import type { GazeQuality, SessionState } from "@calm/attention";

/** What the setup dialog has settled on: the camera is on and calibrated, recorded gaze is chosen, or neither. */
export type SetupReady = {
  quality: GazeQuality;
  sensor: SessionState["sensor"]["kind"];
};

const QUALITY_COPY: Record<GazeQuality, string> = {
  valid: "Gaze tracking is calibrated, so optional gaze check-ins can run.",
  poor: "Gaze tracking was not accurate enough, so gaze check-ins stay off. Thought checks and your own reports still work.",
  missing: "Gaze tracking could not be calibrated, so gaze check-ins stay off.",
  declined: "Gaze tracking is off.",
};

const REPLAY_COPY =
  "This plays a recording, not your camera: it reads the note, looks away for half a minute, then comes back. Watch the chat for the check-in.";

const NO_CAMERA_COPY = "The camera is off. You can still use thought checks and your own reports.";

export function readyCopy(ready: SetupReady): string {
  switch (ready.sensor) {
    case "camera":
      return QUALITY_COPY[ready.quality];
    case "replay":
      return REPLAY_COPY;
    default:
      return NO_CAMERA_COPY;
  }
}
