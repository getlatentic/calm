import type { GazeSample, GazeSensor, Point } from "./gaze";

import { seeded } from "./random";

export type ReplayRegion = "away" | "content" | "lost";

export type ReplaySegment = {
  durationMs: number;
  region: ReplayRegion;
};

/** Where the replay looks, in viewport coordinates: supplied by the page when it is asked. */
export type ReplayGeometry = {
  away(): Point;
  content(): Point;
};

const STEP_MS = 50;

/** Gaze scripts for the demonstration and for tests. Each is labelled as a replay wherever it is shown. */
export const REPLAYS = {
  /** Reads, then looks away from the content for well over the trigger window, then returns. */
  looksAway: [
    { durationMs: 8_000, region: "content" },
    { durationMs: 30_000, region: "away" },
    { durationMs: 20_000, region: "content" },
  ],
  /** Looks away briefly and returns: below the dwell window, so it never triggers. */
  briefGlance: [
    { durationMs: 10_000, region: "content" },
    { durationMs: 6_000, region: "away" },
    { durationMs: 30_000, region: "content" },
  ],
  /** The face is lost for most of the time: quality is poor and nothing may trigger. */
  poorTracking: [
    { durationMs: 8_000, region: "content" },
    { durationMs: 40_000, region: "lost" },
  ],
  /** Gaze stays on the content throughout. */
  steadyReading: [{ durationMs: 60_000, region: "content" }],
} as const satisfies Record<string, readonly ReplaySegment[]>;

export type ReplayName = keyof typeof REPLAYS;

/** Plays a script as if a sensor produced it. Time is driven by `advanceTo`, never by a timer. */
export class ReplaySensor implements GazeSensor {
  readonly kind = "replay" as const;
  /** The replay position: how much of the script has played. */
  get position(): number {
    return this.playedMs;
  }
  private listeners = new Set<(sample: GazeSample) => void>();
  private readonly noise = seeded(7);
  private paused = false;
  private playedMs = 0;
  private running = false;

  /** Where each segment of the script ends, in replay time. */
  private readonly segmentEndsMs: readonly number[];

  constructor(
    private readonly script: readonly ReplaySegment[],
    private readonly geometry: ReplayGeometry,
  ) {
    this.segmentEndsMs = script.reduce<number[]>(
      (ends, segment) => [...ends, (ends.at(-1) ?? 0) + segment.durationMs],
      [],
    );
  }

  /** Emits every sample from the last position up to `elapsedMs` of replay time. */
  advanceTo(elapsedMs: number, sessionStartMs: number): void {
    if (!this.running) {
      return;
    }
    while (this.playedMs + STEP_MS <= elapsedMs) {
      this.playedMs += STEP_MS;
      this.emitAt(this.playedMs, sessionStartMs);
    }
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  start(): Promise<void> {
    this.running = true;
    return Promise.resolve();
  }

  stop(): void {
    this.running = false;
  }

  subscribe(listener: (sample: GazeSample) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitAt(timeMs: number, sessionStartMs: number): void {
    if (this.paused) {
      return;
    }
    const sample = this.sampleAt(timeMs, sessionStartMs);
    if (sample !== null) {
      this.listeners.forEach((listener) => listener(sample));
    }
  }

  private regionAt(timeMs: number): null | ReplayRegion {
    const index = this.segmentEndsMs.findIndex((endMs) => timeMs <= endMs);
    return this.script[index]?.region ?? null;
  }

  private sampleAt(timeMs: number, sessionStartMs: number): GazeSample | null {
    const region = this.regionAt(timeMs);
    if (region === null) {
      return null;
    }
    const tsMs = sessionStartMs + timeMs;
    if (region === "lost") {
      return { tsMs, x: 0, y: 0, valid: false };
    }
    const base = region === "content" ? this.geometry.content() : this.geometry.away();
    const jitter = () => (this.noise() - 0.5) * 24;
    return { tsMs, x: base.x + jitter(), y: base.y + jitter(), valid: true };
  }
}
