import type { SuppressionReason } from "./events";
import type { ProbeConfig } from "./config";
import type { Random } from "./random";

/**
 * Times for the random thought probes, drawn independently of anything the sensor sees.
 * They are the reference measurement: a detector-triggered report cannot score the detector.
 */
export function scheduleProbes(durationMs: number, config: ProbeConfig, random: Random): number[] {
  const start = config.edgeBufferMs;
  const span = durationMs - config.edgeBufferMs - start;
  // A short session fits fewer probes at this spacing; it gets as many as fit rather than none.
  const count = span < 0 ? 0 : Math.min(config.count, Math.floor(span / config.minSpacingMs) + 1);
  if (count <= 0) return [];
  // Draw the gaps instead of the times: the spacing then holds by construction, and the
  // leftover room is shared out at random so no probe time is more likely than another.
  const slack = span - (count - 1) * config.minSpacingMs;
  const cuts = Array.from({ length: count }, () => random() * slack).sort((a, b) => a - b);
  return cuts.map((cut, index) => Math.round(start + cut + index * config.minSpacingMs));
}

export type ProbeContext = {
  answerEntryActive: boolean;
  checkinOnScreen: boolean;
  probeOnScreen: boolean;
}

export type ProbeStep =
  | { action: "none" }
  | { action: "show"; scheduledAtMs: number }
  | { action: "defer"; scheduledAtMs: number; reason: SuppressionReason };

function collision(context: ProbeContext): SuppressionReason | null {
  if (context.answerEntryActive) return "answer_entry";
  if (context.checkinOnScreen) return "checkin_on_screen";
  if (context.probeOnScreen) return "probe_on_screen";
  return null;
}

/** Shows each scheduled probe when it is due, and waits while a prompt would collide with another. */
export class ProbeRunner {
  private nextIndex = 0;
  private retryAtMs = 0;
  private lastDeferral: SuppressionReason | null = null;

  constructor(
    private readonly schedule: readonly number[],
    private readonly retryMs: number,
  ) {}

  get remaining(): number {
    return this.schedule.length - this.nextIndex;
  }

  step(elapsedMs: number, context: ProbeContext): ProbeStep {
    const due = this.schedule[this.nextIndex];
    if (due === undefined || elapsedMs < due || elapsedMs < this.retryAtMs) return { action: "none" };
    const reason = collision(context);
    if (reason !== null) {
      this.retryAtMs = elapsedMs + this.retryMs;
      const repeated = this.lastDeferral === reason;
      this.lastDeferral = reason;
      return repeated ? { action: "none" } : { action: "defer", scheduledAtMs: due, reason };
    }
    this.nextIndex += 1;
    this.lastDeferral = null;
    return { action: "show", scheduledAtMs: due };
  }
}
