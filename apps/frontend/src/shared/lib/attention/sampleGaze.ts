import { type Point, REPLAYS, ReplaySensor } from "@calm/attention";

/** The recorded look-away, then reading for as long as a demo can run, so gaze is known after the check-in. */
const LOOKS_AWAY_THEN_READS = [
  ...REPLAYS.looksAway.slice(0, 2),
  { durationMs: 20 * 60_000, region: "content" as const },
];

/**
 * A point off the left edge of the screen, as a glance away from the device would be. It can lie
 * neither on the note nor on anything beside it, such as a chat, which counts as neutral.
 */
function offScreen(): Point {
  return { x: -240, y: window.innerHeight / 2 };
}

/** The middle of the visible part of the note. */
function middleOf(note: DOMRect): Point {
  const top = Math.max(note.top, 0);
  const bottom = Math.min(note.bottom, window.innerHeight);
  return { x: note.left + note.width / 2, y: (top + bottom) / 2 };
}

/**
 * A recorded gaze pattern played in place of a camera, so the agent can be tried without one: it
 * reads the note, looks away for half a minute, then comes back. Where it "looks" follows the note
 * on screen, so the agent compares it with the note exactly as it would a camera's estimate.
 */
export function sampleGazeSensor(note: () => HTMLElement | null): ReplaySensor {
  const rect = () => note()?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  return new ReplaySensor(LOOKS_AWAY_THEN_READS, { content: () => middleOf(rect()), away: offScreen });
}

/** A recording needs no calibration; it is logged as zero calibration points. */
export const SAMPLE_CALIBRATION = { quality: "valid", meanErrorPx: null, points: 0 } as const;
