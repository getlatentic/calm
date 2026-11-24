import { REPLAYS, ReplaySensor, type Point } from "@calm/attention";

/** A point clear of the note on its left, as a glance off the page would be; it may lie off screen. */
function awayFrom(note: DOMRect): Point {
  return { x: note.left - 240, y: note.top + 120 };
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
  return new ReplaySensor(REPLAYS.looksAway, { content: () => middleOf(rect()), away: () => awayFrom(rect()) });
}

/** A recording needs no calibration; it is logged as zero calibration points. */
export const SAMPLE_CALIBRATION = { quality: "valid", meanErrorPx: null, points: 0 } as const;
