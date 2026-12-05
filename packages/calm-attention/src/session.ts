import type { ApprovedCatalog } from "./catalog";
import type { GazeQuality, InteractionType, PauseReason, ThoughtState } from "./events";
import type { Intent, PageContext, SensorKind, SessionDeps, SessionState, SessionSummary } from "./session-types";
import type { SupportOption } from "./support";

import { DEFAULT_PROBES, DEFAULT_TRIGGER, type ProbeConfig } from "./config";
import { summariseEvidence } from "./evidence";
import { classify, type GazeSensor } from "./gaze";
import { LearnerModel } from "./learner";
import { type ItemAnsweredDetail, type LessonManifest, plannedDurationMs } from "./lesson";
import { decide, type Decision } from "./policy";
import { ProbeRunner, scheduleProbes } from "./probes";
import { Recorder, type SessionExport } from "./recorder";
import { ReplaySensor } from "./replay";
import { SessionLearning } from "./session-learning";
import { summariseSession } from "./session-summary";
import { suggest, type Suggestion } from "./suggestions";
import { SupportFlow } from "./support-flow";
import { sameTrail } from "./trail";
import { TriggerController } from "./trigger";
import { readoutOf, recordTriggerResult, sameReadout } from "./trigger-events";
import { viewFor } from "./view";

/** The gaze window is written to the log this often while nothing else is happening. */
const OBSERVE_EVERY_MS = 5_000;
/** A check-in card that nobody answers closes itself after this long. */
const CHECKIN_TIMEOUT_MS = 45_000;
/** The longest session a probe schedule is drawn over. */
const MAX_SCHEDULE_MS = 15 * 60_000;
/** A reading can run longer than planned, so probes are drawn over at least this long. */
const MIN_SCHEDULE_MS = 10 * 60_000;

const SENSOR_KIND: Record<GazeSensor["kind"], SensorKind> = { webgazer: "camera", replay: "replay", noop: "none" };

const catalogOf = (manifest: LessonManifest): ApprovedCatalog => ({
  materialVersion: manifest.approvedMaterialVersion,
  actions: manifest.actions,
});

export class Session {
  readonly recorder: Recorder;
  private breakOffered = false;
  private readonly catalog: ApprovedCatalog;
  private context: PageContext = {
    tabVisible: true,
    sectionVisible: true,
    answerEntryActive: false,
    contentRect: null,
    neutralRects: [],
  };
  private readonly flow: SupportFlow;
  private readonly intents = new Set<(i: Intent) => void>();
  private lastObservedMs = -Infinity;
  private readonly learner: LearnerModel;
  private readonly learning: SessionLearning;
  private lessonStartedAtMs = 0;
  private readonly listeners = new Set<(s: SessionState) => void>();
  private readonly manifest: LessonManifest;
  private readonly probeConfig: ProbeConfig;
  private runner: null | ProbeRunner = null;
  private sectionEnteredAtMs = 0;
  private sensor: GazeSensor | null = null;
  private started = false;
  private state: SessionState;
  private readonly trigger: TriggerController;
  private unsubscribeSensor: (() => void) | null = null;

  constructor(private readonly deps: SessionDeps) {
    const first = deps.manifest.sections[0];
    if (first === undefined) {
      throw new Error("a lesson needs a section");
    }
    this.recorder = new Recorder({
      sessionId: deps.sessionId,
      objectiveId: deps.manifest.objective.id,
      now: deps.now,
      newId: deps.newId,
      store: deps.store,
    });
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
      emit: (intent) => this.intents.forEach((listener) => listener(intent)),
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
    if (this.state.phase !== "setup") {
      return;
    }
    this.detach();
    this.set({ phase: "idle", sensor: { kind: "none", consent: "none", calibration: "missing" } });
  }

  chooseSupport(option: SupportOption): void {
    this.flow.choose(option);
  }

  completeNoticing(): void {
    this.flow.completeNoticing();
  }

  /** Camera sensing is optional. Declining changes nothing about the lesson. */
  declineSensor(): void {
    this.detach();
    this.recorder.record("sensor_permission", { state: "declined" });
    this.set({ sensor: { kind: "none", consent: "declined", calibration: "declined" } });
  }

  enterSection(sectionId: string): void {
    const index = this.manifest.sections.findIndex((s) => s.id === sectionId);
    if (index < 0) {
      return;
    }
    const changed =
      sectionId !== this.state.sectionId || this.recorder.events.every((e) => e.kind !== "section_entered");
    if (!changed) {
      return;
    }
    this.sectionEnteredAtMs = this.recorder.elapsedMs();
    this.recorder.record("section_entered", { sectionId, index }, { sectionId });
    this.set({ sectionId });
    if (this.state.phase === "active") {
      this.flow.offerReflection();
    }
  }

  // ---- opening the lesson and setting up the sensor ----

  exportSession(includeText: boolean): SessionExport {
    return this.recorder.export(this.thresholdVersion(), includeText);
  }

  finish(): void {
    if (this.state.phase === "review") {
      return;
    }
    this.detach();
    const counts: Record<string, number> = {};
    this.recorder.events.forEach((e) => {
      counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    });
    this.recorder.record("session_summary", { endedAtMs: this.recorder.elapsedMs(), counts });
    this.learning.finish();
    this.set({ phase: "review", overlay: { kind: "review" }, suggestions: suggest(this.learner.profile) });
  }

  /** The learner says they have finished the reread or example they chose; they are asked once whether it helped. */
  finishStrategy(): void {
    if (this.state.phase === "active") {
      this.flow.finishStrategy();
    }
  }

  getState(): SessionState {
    return this.state;
  }

  itemAnswered(detail: ItemAnsweredDetail): void {
    if (this.state.phase === "active") {
      this.flow.itemAnswered(detail);
    }
  }

  /** Records something the learner did on the page besides reading, against the section they are in. */
  noteInteraction(type: Extract<InteractionType, "idle" | "scroll" | "window">, detail: string): void {
    if (this.state.phase !== "active") {
      return;
    }
    this.recorder.record("interaction", { type, detail }, { sectionId: this.state.sectionId });
  }

  onIntent(listener: (i: Intent) => void): () => void {
    this.intents.add(listener);
    return () => this.intents.delete(listener);
  }

  pauseSupport(reason: PauseReason = "learner"): void {
    if (this.state.sensor.consent !== "granted") {
      return;
    }
    this.sensor?.pause();
    this.recorder.record("sensor_permission", { state: "paused", reason });
    this.set({ sensor: { ...this.state.sensor, consent: "paused" } });
  }

  respondToBreak(choice: "keep_going" | "take_break"): void {
    if (this.state.overlay?.kind !== "break") {
      return;
    }
    this.recorder.record("break_response", { choice }, { sectionId: this.state.sectionId });
    this.set({ overlay: null });
    if (choice === "take_break") {
      this.pauseSupport();
    }
  }

  respondToCheckin(choice: "check_in" | "continue_learning"): void {
    if (this.state.overlay?.kind !== "checkin") {
      return;
    }
    this.recorder.record("learner_response", { to: "checkin", choice }, { sectionId: this.state.sectionId });
    if (choice === "check_in") {
      this.set({ overlay: { kind: "probe", origin: "detector_triggered" } });
    } else {
      this.recorder.record("checkin_dismissed", { reason: "not_now" }, { sectionId: this.state.sectionId });
      this.set({ overlay: null });
    }
  }

  // ---- the clock ----

  /** The learner accepts or declines a suggestion made from their own history. */
  respondToSuggestion(id: Suggestion["id"], accepted: boolean): void {
    const suggestion = this.state.suggestions.find((s) => s.id === id);
    if (suggestion === undefined) {
      return;
    }
    this.recorder.record("suggestion_response", { suggestion: id, accepted });
    if (accepted) {
      this.learner.applyChange(suggestion.change);
    }
    this.set({ suggestions: this.state.suggestions.filter((s) => s.id !== id) });
  }

  resumeSupport(reason: PauseReason = "learner"): void {
    if (this.state.sensor.consent !== "paused") {
      return;
    }
    this.sensor?.resume();
    this.recorder.record("sensor_permission", { state: "resumed", reason });
    this.set({ sensor: { ...this.state.sensor, consent: "granted" } });
  }

  /** The learner says their mind wandered. Support options follow: this is their report. */
  selfCaught(): void {
    if (this.state.phase !== "active" || this.state.overlay !== null) {
      return;
    }
    const elapsed = this.recorder.elapsedMs();
    this.recorder.record("self_caught_drift", {}, { sectionId: this.state.sectionId, origin: "self_caught" });
    this.learning.selfCaught(this.trigger.peek(elapsed), elapsed - this.lessonStartedAtMs, this.state.sectionId);
    this.flow.open("self_caught");
  }

  /** Used when the camera could not start: the lesson and the random probes carry on. */
  sensorUnavailable(): void {
    this.detach();
    this.recorder.record("sensor_permission", { state: "unavailable" });
    this.set({ sensor: { kind: "none", consent: "declined", calibration: "missing" } });
  }

  setContext(patch: Partial<PageContext>): void {
    const before = this.context;
    this.context = { ...before, ...patch };
    if (patch.answerEntryActive !== undefined && patch.answerEntryActive !== before.answerEntryActive) {
      this.recorder.record(
        "interaction",
        { type: patch.answerEntryActive ? "focus_answer" : "blur_answer" },
        { sectionId: this.state.sectionId },
      );
    }
    if (patch.tabVisible !== undefined && patch.tabVisible !== before.tabVisible) {
      this.recorder.record(
        "interaction",
        { type: "visibility", detail: patch.tabVisible ? "visible" : "hidden" },
        { sectionId: this.state.sectionId },
      );
    }
  }

  // ---- the learner's responses ----

  skipProbe(): void {
    if (this.state.overlay?.kind !== "probe") {
      return;
    }
    this.recorder.record("probe_dismissed", {}, { sectionId: this.state.sectionId, origin: this.state.overlay.origin });
    this.set({ overlay: null });
  }

  startLesson(): void {
    this.lessonStartedAtMs = this.recorder.elapsedMs();
    this.trigger.startWindow(this.lessonStartedAtMs);
    const duration = Math.min(Math.max(plannedDurationMs(this.manifest), MIN_SCHEDULE_MS), MAX_SCHEDULE_MS);
    this.runner = new ProbeRunner(
      scheduleProbes(duration, this.probeConfig, this.deps.random),
      this.probeConfig.retryMs,
    );
    void this.sensor?.start();
    this.set({ phase: "active" });
    this.enterSection(this.state.sectionId);
  }

  submitAwareness(priorAwareness: boolean): void {
    const { overlay } = this.state;
    if (overlay?.kind !== "awareness") {
      return;
    }
    this.recorder.record(
      "awareness_reported",
      { priorAwareness, refersToEventId: overlay.refersToEventId },
      { sectionId: this.state.sectionId },
    );
    this.flow.open("awareness");
  }

  submitReflection(helped: "no" | "somewhat" | "yes" | null, text: null | string): void {
    this.flow.submitReflection(helped, text);
  }

  submitThought(state: ThoughtState): void {
    const { overlay } = this.state;
    if (overlay?.kind !== "probe") {
      return;
    }
    const event = this.recorder.record(
      "thought_reported",
      { state },
      { sectionId: this.state.sectionId, origin: overlay.origin },
    );
    this.learning.thought(
      state,
      overlay.origin,
      this.recorder.elapsedMs() - this.lessonStartedAtMs,
      this.state.sectionId,
    );
    this.set({ overlay: state === "task_unrelated" ? { kind: "awareness", refersToEventId: event.eventId } : null });
  }

  subscribe(listener: (s: SessionState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** What the review screen reports. */
  summary(): SessionSummary {
    return summariseSession(this.manifest, this.recorder.events);
  }

  /** Called on a regular tick while the lesson is open. */
  tick(): void {
    if (this.state.phase !== "active") {
      return;
    }
    const elapsed = this.recorder.elapsedMs();
    if (this.sensor instanceof ReplaySensor) {
      this.sensor.advanceTo(elapsed - this.lessonStartedAtMs, this.lessonStartedAtMs);
    }
    this.flow.checkEnactment(elapsed);
    this.updateReadout(elapsed);
    this.closeStaleCheckin(elapsed);
    this.runProbe(elapsed);
    if (this.state.overlay === null) {
      this.evaluateTrigger(elapsed);
    }
    this.offerBreak(elapsed);
  }

  useSensor(
    sensor: GazeSensor,
    calibration: { meanErrorPx: null | number; points: number; quality: GazeQuality },
    adultConfirmed: boolean,
  ): void {
    this.detach();
    this.sensor = sensor;
    this.unsubscribeSensor = sensor.subscribe((sample) => {
      // A browser sensor stamps with its own clock; session time is the one the trigger reads.
      const stamped = sensor.kind === "replay" ? sample : { ...sample, tsMs: this.recorder.elapsedMs() };
      this.trigger.ingest(classify(stamped, this.context.contentRect, this.context.neutralRects));
    });
    this.recorder.record("sensor_permission", { state: "granted", adultConfirmed });
    this.recorder.record("sensor_calibrated", calibration);
    this.set({ sensor: { kind: SENSOR_KIND[sensor.kind], consent: "granted", calibration: calibration.quality } });
  }

  private closeStaleCheckin(elapsed: number): void {
    const { overlay } = this.state;
    if (overlay?.kind === "checkin" && elapsed - overlay.shownAtMs >= CHECKIN_TIMEOUT_MS) {
      this.recorder.record("checkin_dismissed", { reason: "timeout" }, { sectionId: this.state.sectionId });
      this.set({ overlay: null });
    }
  }

  private decision(): Decision {
    return decide("S2", viewFor("S2", summariseEvidence(this.recorder.events)), this.catalog);
  }

  // ---- a break at the time this learner's attention tends to drift ----

  private detach(): void {
    this.unsubscribeSensor?.();
    this.unsubscribeSensor = null;
    this.sensor?.stop();
    this.sensor = null;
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
    const recorded = recordTriggerResult(this.recorder, result, {
      sectionId: this.state.sectionId,
      thresholdVersion: this.thresholdVersion(),
      observeWindow,
    });
    if (recorded === "observed") {
      this.lastObservedMs = elapsed;
    }
    if (recorded !== "triggered" || result.action !== "trigger") {
      return;
    }
    this.trigger.recordTriggered(elapsed);
    this.learning.checkinShown();
    this.learning.promptShown(result.features);
    this.set({ overlay: { kind: "checkin", shownAtMs: elapsed } });
  }

  /** Offers the break the learner asked for, once, at a moment nothing else is on screen. */
  private offerBreak(elapsed: number): void {
    const afterMs = this.learner.profile.preferences.breakAfterMs;
    if (afterMs === null || this.breakOffered || this.state.overlay !== null || this.context.answerEntryActive) {
      return;
    }
    if (elapsed - this.lessonStartedAtMs < afterMs) {
      return;
    }
    this.breakOffered = true;
    this.recorder.record("break_suggested", { afterMs }, { sectionId: this.state.sectionId });
    this.set({ overlay: { kind: "break", afterMs } });
  }

  // ---- pause, finish, export ----

  private runProbe(elapsed: number): void {
    if (this.runner === null) {
      return;
    }
    const { overlay } = this.state;
    const step = this.runner.step(elapsed - this.lessonStartedAtMs, {
      answerEntryActive: this.context.answerEntryActive,
      checkinOnScreen: overlay?.kind === "checkin",
      probeOnScreen: overlay !== null && overlay.kind !== "checkin",
    });
    if (step.action === "defer") {
      this.recorder.record(
        "probe_deferred",
        { scheduledAtMs: step.scheduledAtMs, reason: step.reason },
        { sectionId: this.state.sectionId },
      );
    } else if (step.action === "show") {
      this.recorder.record(
        "probe_shown",
        { scheduledAtMs: step.scheduledAtMs, actualAtMs: elapsed - this.lessonStartedAtMs },
        { sectionId: this.state.sectionId, origin: "random" },
      );
      this.learning.promptShown(this.trigger.peek(elapsed));
      this.set({ overlay: { kind: "probe", origin: "random" }, probesShown: this.state.probesShown + 1 });
    }
  }

  private set(patch: Partial<SessionState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener(this.state));
  }

  /** The values every decision of this session was made with, so an export is self-describing. */
  private thresholds(): Record<string, number> {
    const numbers = Object.entries(this.deps.trigger ?? DEFAULT_TRIGGER).filter(
      (entry): entry is [string, number] => typeof entry[1] === "number",
    );
    return Object.fromEntries(numbers);
  }

  private thresholdVersion(): string {
    return (this.deps.trigger ?? DEFAULT_TRIGGER).thresholdVersion;
  }

  private updateReadout(elapsed: number): void {
    const sensing = this.state.sensor.consent === "granted" || this.state.sensor.consent === "paused";
    const gaze = this.state.sensor.consent === "granted" ? readoutOf(this.trigger.peek(elapsed)) : null;
    const trail = sensing ? this.trigger.trail(elapsed) : null;
    if (sameReadout(gaze, this.state.gaze) && sameTrail(trail, this.state.trail)) {
      return;
    }
    this.set({ gaze, trail });
  }
}

export type { Intent, PageContext, SessionDeps, SessionState, SessionSummary } from "./session-types";
export { ENACT_DWELL_MS } from "./support-flow";
