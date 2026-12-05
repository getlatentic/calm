import type { GazeFeatures, GazeQuality, SuppressionReason } from "./events";
import type { TriggerConfig } from "./config";
import { HeuristicDecider, type Decider, type Verdict } from "./decider";
import { featuresOf } from "./features";
import type { ClassifiedSample } from "./gaze";
import { gazeTrail, TRAIL_SLOTS, TRAIL_SPAN_MS, type GazeSlot } from "./trail";

export type Consent = "granted" | "declined" | "none" | "paused";

/** What is true of the page and the session at the moment the controller is asked. */
export type TriggerContext = {
  consent: Consent;
  calibration: GazeQuality;
  tabVisible: boolean;
  sectionVisible: boolean;
  answerEntryActive: boolean;
  probeOnScreen: boolean;
  checkinOnScreen: boolean;
}

export type TriggerResult =
  | { action: "none"; features: GazeFeatures | null }
  | { action: "trigger"; reason: "gaze_out_of_content"; features: GazeFeatures; verdict: Verdict; decider: string; cooldownRemainingMs: number }
  | { action: "suppress"; reason: SuppressionReason; features: GazeFeatures | null; cooldownRemainingMs: number };

/** Gates about the learner's consent and tracking, which are reported without a candidate window. */
const ENVIRONMENT_GATES: ReadonlySet<SuppressionReason> = new Set(["camera_declined", "no_consent", "support_paused", "poor_quality"]);

function consentGate(c: TriggerContext): SuppressionReason | null {
  if (c.consent === "declined") return "camera_declined";
  if (c.consent === "none") return "no_consent";
  if (c.consent === "paused") return "support_paused";
  return c.calibration === "valid" ? null : "poor_quality";
}

function screenGate(c: TriggerContext): SuppressionReason | null {
  if (!c.tabVisible) return "tab_hidden";
  if (!c.sectionVisible) return "section_not_visible";
  if (c.answerEntryActive) return "answer_entry";
  if (c.probeOnScreen) return "probe_on_screen";
  return c.checkinOnScreen ? "checkin_on_screen" : null;
}

/**
 * Decides whether to ask a neutral check-in. A trigger is a request to check in, never a
 * prediction that the learner's mind is wandering, and every gate below fails towards silence.
 */
export class TriggerController {
  private samples: ClassifiedSample[] = [];
  private windowStartedMs: number | null = null;
  private lastTriggerMs: number | null = null;
  private triggered = 0;
  private lastSuppression: SuppressionReason | null = null;

  constructor(
    private readonly config: TriggerConfig,
    private readonly decider: Decider = new HeuristicDecider(config),
  ) {}

  get deciderId(): string {
    return this.decider.id;
  }

  get checkinsTriggered(): number {
    return this.triggered;
  }

  /**
   * Starts watching when the lesson starts. The window slides over the last few seconds and moving
   * between sections does not reset it: each sample was already judged against the section on screen
   * when it arrived, so a learner who reads through the sections is not locked out of a check-in.
   */
  startWindow(nowMs: number): void {
    this.samples = [];
    this.windowStartedMs = nowMs;
    this.lastSuppression = null;
  }

  ingest(sample: ClassifiedSample): void {
    this.samples.push(sample);
    const oldest = sample.tsMs - this.config.offContentDwellMs * 2;
    if (this.samples.length > 0 && (this.samples[0]?.tsMs ?? 0) < oldest) {
      this.samples = this.samples.filter((s) => s.tsMs >= oldest);
    }
  }

  /** Call once the check-in is on screen. */
  recordTriggered(nowMs: number): void {
    this.lastTriggerMs = nowMs;
    this.triggered += 1;
    this.lastSuppression = null;
  }

  cooldownRemainingMs(nowMs: number): number {
    return this.lastTriggerMs === null ? 0 : Math.max(0, this.lastTriggerMs + this.config.cooldownMs - nowMs);
  }

  /** The last half-minute of gaze, for a readout. Null before the window starts. */
  trail(nowMs: number): GazeSlot[] | null {
    if (this.windowStartedMs === null) return null;
    return gazeTrail(this.samples, { nowMs, spanMs: Math.min(TRAIL_SPAN_MS, this.config.offContentDwellMs * 2), slots: TRAIL_SLOTS, sinceMs: this.windowStartedMs });
  }

  /** The current window, for a readout: it changes nothing and logs nothing. */
  peek(nowMs: number): GazeFeatures | null {
    return this.windowFeatures(nowMs);
  }

  evaluate(nowMs: number, context: TriggerContext): TriggerResult {
    const cooldown = this.cooldownRemainingMs(nowMs);
    const blocked = this.blockedBy(context, cooldown);
    const features = this.windowFeatures(nowMs);
    const verdict = this.consult(nowMs, features, blocked);
    const candidate = verdict?.propose === true;

    if (blocked !== null) {
      return candidate || ENVIRONMENT_GATES.has(blocked) ? this.suppress(blocked, features, cooldown) : this.quiet(features);
    }
    if (!candidate || features === null) return this.quiet(features);
    return { action: "trigger", reason: "gaze_out_of_content", features, verdict, decider: this.decider.id, cooldownRemainingMs: cooldown };
  }

  /** Nothing is sent to a decider while consent or tracking blocks the session. */
  private consult(nowMs: number, features: GazeFeatures | null, blocked: SuppressionReason | null): Verdict | null {
    const environmentBlocked = blocked !== null && ENVIRONMENT_GATES.has(blocked);
    return features === null || environmentBlocked ? null : this.decider.verdict(nowMs, features);
  }

  private quiet(features: GazeFeatures | null): TriggerResult {
    this.lastSuppression = null;
    return { action: "none", features };
  }

  /** Dedupes: the same suppression is reported once, not on every tick. */
  private suppress(reason: SuppressionReason, features: GazeFeatures | null, cooldown: number): TriggerResult {
    if (this.lastSuppression === reason) return { action: "none", features };
    this.lastSuppression = reason;
    return { action: "suppress", reason, features, cooldownRemainingMs: cooldown };
  }

  private blockedBy(c: TriggerContext, cooldown: number): SuppressionReason | null {
    return consentGate(c) ?? screenGate(c) ?? this.limitGate(cooldown);
  }

  private limitGate(cooldown: number): SuppressionReason | null {
    if (this.triggered >= this.config.maxDetectorCheckins) return "rate_limit";
    return cooldown > 0 ? "cooldown" : null;
  }

  private windowFeatures(nowMs: number): GazeFeatures | null {
    if (this.windowStartedMs === null) return null;
    if (nowMs - this.windowStartedMs < this.config.offContentDwellMs) return null;
    return featuresOf(this.samples, nowMs, this.config);
  }
}
