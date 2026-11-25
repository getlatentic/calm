import { DEFAULT_PROBES, DEFAULT_TRIGGER, type ProbeConfig } from "./config";
import type { ApprovedCatalog } from "./catalog";
import type { Intent, PageContext, SessionDeps, SessionState, SessionSummary } from "./session-types";
import { summariseSession } from "./session-summary";
import { summariseEvidence } from "./evidence";
import type { GazeQuality, ThoughtState } from "./events";
import { classify, type GazeSensor } from "./gaze";
import { plannedDurationMs, type ItemAnsweredDetail, type LessonManifest } from "./lesson";
import { decide, type Decision } from "./policy";
import { ProbeRunner, scheduleProbes } from "./probes";
import { Recorder, type SessionExport } from "./recorder";
import { ReplaySensor } from "./replay";
import type { SupportOption } from "./support";
import { SupportFlow } from "./support-flow";
import { LearnerModel } from "./learner";
import { readoutOf, recordTriggerResult, sameReadout } from "./trigger-events";
import { SessionLearning } from "./session-learning";
import { suggest, type Suggestion } from "./suggestions";
import { sameTrail } from "./trail";
import { TriggerController } from "./trigger";
import { viewFor } from "./view";

/** The gaze window is written to the log this often while nothing else is happening. */
const OBSERVE_EVERY_MS = 5_000;
/** A check-in card that nobody answers closes itself after this long. */
export const CHECKIN_TIMEOUT_MS = 45_000;
/** The longest session a probe schedule is drawn over. */
const MAX_SCHEDULE_MS = 15 * 60_000;
/** A reading can run longer than planned, so probes are drawn over at least this long. */
const MIN_SCHEDULE_MS = 10 * 60_000;

const catalogOf = (manifest: LessonManifest): ApprovedCatalog => ({ materialVersion: manifest.approvedMaterialVersion, actions: manifest.actions });

export class Session {
  readonly recorder: Recorder;
  private manifest: LessonManifest;
  private catalog: ApprovedCatalog;
  private readonly trigger: TriggerController;
  private readonly probeConfig: ProbeConfig;
  private state: SessionState;
  private context: PageContext = { tabVisible: true, sectionVisible: true, answerEntryActive: false, contentRect: null, neutralRects: [] };
  private readonly listeners = new Set<(s: SessionState) => void>();
  private readonly intents = new Set<(i: Intent) => void>();
  private sensor: GazeSensor | null = null;
  private unsubscribeSensor: (() => void) | null = null;
  private runner: ProbeRunner | null = null;
  private sectionEnteredAtMs = 0;
  private lastObservedMs = -Infinity;
  private readonly flow: SupportFlow;
  private lessonStartedAtMs = 0;
  private readonly learner: LearnerModel;
  private readonly learning: SessionLearning;
  private breakOffered = false;
  private started = false;

  constructor(private readonly deps: SessionDeps) {
    const first = deps.manifest.sections[0];
    if (first === undefined) throw new Error("a lesson needs a section");
    this.recorder = new Recorder(deps.sessionId, deps.manifest.objective.id, deps.now, deps.newId, deps.store);
    this.learner = deps.learner ?? new LearnerModel();
    this.manifest = deps.manifest;
    this.catalog = catalogOf(deps.manifest);
    this.learning = new SessionLearning(this.learner, this.recorder);
    this.flow = new SupportFlow({
      recorder: this.recorder,
      manifest: () => this.manifest,
      catalog: () => this.catalog,
      learning: this.learning,
      sectionId: () => this.state.sectionId,
      sectionEnteredAtMs: () => this.sectionEnteredAtMs,
      overlay: () => this.state.overlay,
      setOverlay: (overlay) => this.set({ overlay }),
      emit: (intent) => {
        for (const listener of this.intents) listener(intent);
      },
      decision: () => this.decision(),
      ranking: () => this.learner.ranking(),
    });
    this.trigger = new TriggerController(deps.trigger ?? DEFAULT_TRIGGER, deps.decider?.());
    this.probeConfig = deps.probes ?? DEFAULT_PROBES;
    this.state = {
      phase: "idle",
      overlay: null,
      sectionId: first.id,
      sensor: { kind: "none", consent: "none", calibration: "missing" },
      probesShown: 0,
      gaze: null,
      trail: null,
      suggestions: [],
    };
  }

  getState(): SessionState {
    return this.state;
  }

  subscribe(listener: (s: SessionState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onIntent(listener: (i: Intent) => void): () => void {
    this.intents.add(listener);
    return () => this.intents.delete(listener);
  }

  /**
   * A note written section by section grows while it is read: later sections, and the supports
   * they hold, join the same lesson. Nothing already known may go, so the learner's place and
   * everything recorded against it stay valid.
   */
  extendLesson(next: LessonManifest): void {
    if (next.lessonId !== this.manifest.lessonId) throw new Error("a lesson can only grow into itself");
    const ids = new Set(next.sections.map((s) => s.id));
    if (!this.manifest.sections.every((s) => ids.has(s.id))) throw new Error("a growing lesson keeps every section it had");
    this.manifest = next;
    this.catalog = catalogOf(next);
  }

  private set(patch: Partial<SessionState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener(this.state);
  }

  /** The values every decision of this session was made with, so an export is self-describing. */
  private thresholds(): Record<string, number> {
    const { thresholdVersion: _version, ...numbers } = this.deps.trigger ?? DEFAULT_TRIGGER;
    return numbers;
  }

  private thresholdVersion(): string {
    return (this.deps.trigger ?? DEFAULT_TRIGGER).thresholdVersion;
  }

  // ---- opening the lesson and setting up the sensor ----

  /** Open the approved lesson: the learner goes straight in, with sensor settings in view. */
  begin(): void {
    if (!this.started) {
      this.started = true;
      this.recorder.record("session_started", {
        lessonId: this.manifest.lessonId,
        approvedMaterialVersion: this.manifest.approvedMaterialVersion,
        plannedDurationMs: plannedDurationMs(this.manifest),
        thresholdVersion: this.thresholdVersion(),
        thresholds: this.thresholds(),
        decider: this.trigger.deciderId,
      });
    }
    this.set({ phase: "setup" });
  }

  /** The learner closed setup without starting: nothing is sensed, and they can set up again later. */
  cancelSetup(): void {
    if (this.state.phase !== "setup") return;
    this.detach();
    this.set({ phase: "idle", sensor: { kind: "none", consent: "none", calibration: "missing" } });
  }

  /** Camera sensing is optional. Declining changes nothing about the lesson. */
  declineSensor(): void {
    this.detach();
    this.recorder.record("sensor_permission", { state: "declined" });
    this.set({ sensor: { kind: "none", consent: "declined", calibration: "declined" } });
  }

  /** Used when the camera could not start: the lesson and the random probes carry on. */
  sensorUnavailable(): void {
    this.detach();
    this.recorder.record("sensor_permission", { state: "unavailable" });
    this.set({ sensor: { kind: "none", consent: "declined", calibration: "missing" } });
  }

  useSensor(sensor: GazeSensor, calibration: { quality: GazeQuality; meanErrorPx: number | null; points: number }, adultConfirmed: boolean): void {
    this.detach();
    this.sensor = sensor;
    this.unsubscribeSensor = sensor.subscribe((sample) => {
      // A browser sensor stamps with its own clock; session time is the one the trigger reads.
      const stamped = sensor.kind === "replay" ? sample : { ...sample, tsMs: this.recorder.elapsedMs() };
      this.trigger.ingest(classify(stamped, this.context.contentRect, this.context.neutralRects));
    });
    this.recorder.record("sensor_permission", { state: "granted", adultConfirmed });
    this.recorder.record("sensor_calibrated", calibration);
    this.set({ sensor: { kind: sensor.kind === "webgazer" ? "camera" : sensor.kind === "replay" ? "replay" : "none", consent: "granted", calibration: calibration.quality } });
  }

  private detach(): void {
    this.unsubscribeSensor?.();
    this.unsubscribeSensor = null;
    this.sensor?.stop();
    this.sensor = null;
  }

  startLesson(): void {
    this.lessonStartedAtMs = this.recorder.elapsedMs();
    this.trigger.startWindow(this.lessonStartedAtMs);
    const duration = Math.min(Math.max(plannedDurationMs(this.manifest), MIN_SCHEDULE_MS), MAX_SCHEDULE_MS);
    this.runner = new ProbeRunner(scheduleProbes(duration, this.probeConfig, this.deps.random), this.probeConfig.retryMs);
    void this.sensor?.start();
    this.set({ phase: "active" });
    this.enterSection(this.state.sectionId);
  }

  setContext(patch: Partial<PageContext>): void {
    const before = this.context;
    this.context = { ...before, ...patch };
    if (patch.answerEntryActive !== undefined && patch.answerEntryActive !== before.answerEntryActive) {
      this.recorder.record("interaction", { type: patch.answerEntryActive ? "focus_answer" : "blur_answer" }, { sectionId: this.state.sectionId });
    }
    if (patch.tabVisible !== undefined && patch.tabVisible !== before.tabVisible) {
      this.recorder.record("interaction", { type: "visibility", detail: patch.tabVisible ? "visible" : "hidden" }, { sectionId: this.state.sectionId });
    }
  }

  enterSection(sectionId: string): void {
    const index = this.manifest.sections.findIndex((s) => s.id === sectionId);
    if (index < 0) return;
    const changed = sectionId !== this.state.sectionId || this.recorder.events.every((e) => e.kind !== "section_entered");
    if (!changed) return;
    this.sectionEnteredAtMs = this.recorder.elapsedMs();
    this.recorder.record("section_entered", { sectionId, index }, { sectionId });
    this.set({ sectionId });
    if (this.state.phase === "active") this.flow.offerReflection();
  }

  // ---- the clock ----

  /** Called on a regular tick while the lesson is open. */
  tick(): void {
    if (this.state.phase !== "active") return;
    const elapsed = this.recorder.elapsedMs();
    if (this.sensor instanceof ReplaySensor) this.sensor.advanceTo(elapsed - this.lessonStartedAtMs, this.lessonStartedAtMs);
    this.flow.checkEnactment(elapsed);
    this.updateReadout(elapsed);
    this.closeStaleCheckin(elapsed);
    this.runProbe(elapsed);
    if (this.state.overlay === null) this.evaluateTrigger(elapsed);
    this.offerBreak(elapsed);
  }

  private updateReadout(elapsed: number): void {
    const sensing = this.state.sensor.consent === "granted" || this.state.sensor.consent === "paused";
    const gaze = this.state.sensor.consent === "granted" ? readoutOf(this.trigger.peek(elapsed)) : null;
    const trail = sensing ? this.trigger.trail(elapsed) : null;
    if (sameReadout(gaze, this.state.gaze) && sameTrail(trail, this.state.trail)) return;
    this.set({ gaze, trail });
  }

  private closeStaleCheckin(elapsed: number): void {
    const overlay = this.state.overlay;
    if (overlay?.kind === "checkin" && elapsed - overlay.shownAtMs >= CHECKIN_TIMEOUT_MS) {
      this.recorder.record("checkin_dismissed", { reason: "timeout" }, { sectionId: this.state.sectionId });
      this.set({ overlay: null });
    }
  }

  private runProbe(elapsed: number): void {
    if (this.runner === null) return;
    const overlay = this.state.overlay;
    const step = this.runner.step(elapsed - this.lessonStartedAtMs, {
      answerEntryActive: this.context.answerEntryActive,
      checkinOnScreen: overlay?.kind === "checkin",
      probeOnScreen: overlay !== null && overlay.kind !== "checkin",
    });
    if (step.action === "defer") {
      this.recorder.record("probe_deferred", { scheduledAtMs: step.scheduledAtMs, reason: step.reason }, { sectionId: this.state.sectionId });
    } else if (step.action === "show") {
      this.recorder.record("probe_shown", { scheduledAtMs: step.scheduledAtMs, actualAtMs: elapsed - this.lessonStartedAtMs }, { sectionId: this.state.sectionId, origin: "random" });
      this.learning.promptShown(this.trigger.peek(elapsed));
      this.set({ overlay: { kind: "probe", origin: "random" }, probesShown: this.state.probesShown + 1 });
    }
  }

  private evaluateTrigger(elapsed: number): void {
    const { consent, calibration } = this.state.sensor;
    const result = this.trigger.evaluate(elapsed, {
      consent,
      calibration,
      tabVisible: this.context.tabVisible,
      sectionVisible: this.context.sectionVisible,
      answerEntryActive: this.context.answerEntryActive,
      probeOnScreen: false,
      checkinOnScreen: false,
    });
    const observeWindow = consent === "granted" && elapsed - this.lastObservedMs >= OBSERVE_EVERY_MS;
    const recorded = recordTriggerResult(this.recorder, result, { sectionId: this.state.sectionId, thresholdVersion: this.thresholdVersion(), observeWindow });
    if (recorded === "observed") this.lastObservedMs = elapsed;
    if (recorded !== "triggered" || result.action !== "trigger") return;
    this.trigger.recordTriggered(elapsed);
    this.learning.checkinShown();
    this.learning.promptShown(result.features);
    this.set({ overlay: { kind: "checkin", shownAtMs: elapsed } });
  }

  // ---- the learner's responses ----

  /** The learner says their mind wandered. Support options follow: this is their report. */
  selfCaught(): void {
    if (this.state.phase !== "active" || this.state.overlay !== null) return;
    const elapsed = this.recorder.elapsedMs();
    this.recorder.record("self_caught_drift", {}, { sectionId: this.state.sectionId, origin: "self_caught" });
    this.learning.selfCaught(this.trigger.peek(elapsed), elapsed - this.lessonStartedAtMs, this.state.sectionId);
    this.flow.open("self_caught");
  }

  respondToCheckin(choice: "check_in" | "continue_learning"): void {
    if (this.state.overlay?.kind !== "checkin") return;
    this.recorder.record("learner_response", { to: "checkin", choice }, { sectionId: this.state.sectionId });
    if (choice === "check_in") {
      this.set({ overlay: { kind: "probe", origin: "detector_triggered" } });
    } else {
      this.recorder.record("checkin_dismissed", { reason: "not_now" }, { sectionId: this.state.sectionId });
      this.set({ overlay: null });
    }
  }

  submitThought(state: ThoughtState): void {
    const overlay = this.state.overlay;
    if (overlay?.kind !== "probe") return;
    const event = this.recorder.record("thought_reported", { state }, { sectionId: this.state.sectionId, origin: overlay.origin });
    this.learning.thought(state, overlay.origin, this.recorder.elapsedMs() - this.lessonStartedAtMs, this.state.sectionId);
    this.set({ overlay: state === "task_unrelated" ? { kind: "awareness", refersToEventId: event.eventId } : null });
  }

  skipProbe(): void {
    if (this.state.overlay?.kind !== "probe") return;
    this.recorder.record("probe_dismissed", {}, { sectionId: this.state.sectionId, origin: this.state.overlay.origin });
    this.set({ overlay: null });
  }

  submitAwareness(priorAwareness: boolean): void {
    const overlay = this.state.overlay;
    if (overlay?.kind !== "awareness") return;
    this.recorder.record("awareness_reported", { priorAwareness, refersToEventId: overlay.refersToEventId }, { sectionId: this.state.sectionId });
    this.flow.open("awareness");
  }

  private decision(): Decision {
    return decide("S2", viewFor("S2", summariseEvidence(this.recorder.events)), this.catalog);
  }

  chooseSupport(option: SupportOption): void {
    this.flow.choose(option);
  }

  completeNoticing(): void {
    this.flow.completeNoticing();
  }

  /** The learner says they have finished the reread or example they chose; they are asked once whether it helped. */
  finishStrategy(): void {
    if (this.state.phase === "active") this.flow.finishStrategy();
  }

  itemAnswered(detail: ItemAnsweredDetail): void {
    if (this.state.phase === "active") this.flow.itemAnswered(detail);
  }

  submitReflection(helped: "yes" | "somewhat" | "no" | null, text: string | null): void {
    this.flow.submitReflection(helped, text);
  }

  // ---- a break at the time this learner's attention tends to drift ----

  /** Offers the break the learner asked for, once, at a moment nothing else is on screen. */
  private offerBreak(elapsed: number): void {
    const afterMs = this.learner.profile.preferences.breakAfterMs;
    if (afterMs === null || this.breakOffered || this.state.overlay !== null || this.context.answerEntryActive) return;
    if (elapsed - this.lessonStartedAtMs < afterMs) return;
    this.breakOffered = true;
    this.recorder.record("break_suggested", { afterMs }, { sectionId: this.state.sectionId });
    this.set({ overlay: { kind: "break", afterMs } });
  }

  respondToBreak(choice: "take_break" | "keep_going"): void {
    if (this.state.overlay?.kind !== "break") return;
    this.recorder.record("break_response", { choice }, { sectionId: this.state.sectionId });
    this.set({ overlay: null });
    if (choice === "take_break") this.pauseSupport();
  }

  /** The learner accepts or declines a suggestion made from their own history. */
  respondToSuggestion(id: Suggestion["id"], accepted: boolean): void {
    const suggestion = this.state.suggestions.find((s) => s.id === id);
    if (suggestion === undefined) return;
    this.recorder.record("suggestion_response", { suggestion: id, accepted });
    if (accepted) this.learner.applyChange(suggestion.change);
    this.set({ suggestions: this.state.suggestions.filter((s) => s.id !== id) });
  }

  // ---- pause, finish, export ----

  pauseSupport(): void {
    if (this.state.sensor.consent !== "granted") return;
    this.sensor?.pause();
    this.recorder.record("sensor_permission", { state: "paused" });
    this.set({ sensor: { ...this.state.sensor, consent: "paused" } });
  }

  resumeSupport(): void {
    if (this.state.sensor.consent !== "paused") return;
    this.sensor?.resume();
    this.recorder.record("sensor_permission", { state: "resumed" });
    this.set({ sensor: { ...this.state.sensor, consent: "granted" } });
  }

  finish(): void {
    if (this.state.phase === "review") return;
    this.detach();
    const counts: Record<string, number> = {};
    for (const e of this.recorder.events) counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    this.recorder.record("session_summary", { endedAtMs: this.recorder.elapsedMs(), counts });
    this.learning.finish();
    this.set({ phase: "review", overlay: { kind: "review" }, suggestions: suggest(this.learner.profile) });
  }

  /** What the review screen reports. */
  summary(): SessionSummary {
    return summariseSession(this.manifest, this.recorder.events);
  }

  exportSession(includeText: boolean): SessionExport {
    return this.recorder.export(this.thresholdVersion(), includeText);
  }
}

export type { Intent, Overlay, PageContext, SensorKind, SessionDeps, SessionState, SessionSummary } from "./session-types";
export { ENACT_DWELL_MS } from "./support-flow";
