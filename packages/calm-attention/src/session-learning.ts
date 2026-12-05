import type { GazeFeatures, ProbeOrigin, SupportKind, ThoughtState } from "./events";
import type { LabelOrigin, LearnerModel } from "./learner";
import type { Recorder } from "./recorder";

type LabelRequest = {
  thought: ThoughtState;
  origin: LabelOrigin | "random";
  features: GazeFeatures | null;
  sectionId: string;
  recorded: ProbeOrigin;
};

const HELPED_VALUE = { yes: 1, somewhat: 0.5, no: 0 } as const;

/**
 * Turns what a learner reports during a session into what the learner model learns: which window
 * each answer belongs to, how far to trust it, and when drift first showed.
 */
export class SessionLearning {
  private promptWindow: GazeFeatures | null = null;
  private driftOnsetMs: number | null = null;

  constructor(
    private readonly learner: LearnerModel,
    private readonly recorder: Recorder,
  ) {}

  /** A probe or check-in is about to be shown: remember what the window looked like just before. */
  promptShown(features: GazeFeatures | null): void {
    this.promptWindow = features;
  }

  checkinShown(): void {
    this.learner.observeCheckin();
  }

  /** The learner answered a thought probe. Only a window that existed can be learned against. */
  thought(thought: ThoughtState, origin: ProbeOrigin, lessonMs: number, sectionId: string): void {
    const features = this.promptWindow;
    this.promptWindow = null;
    this.label({ thought, origin: origin === "detector_triggered" ? "detector_triggered" : "random", features, sectionId, recorded: origin });
    if (thought !== "task_unrelated") return;
    this.markDrift(lessonMs);
    if (origin === "detector_triggered") this.learner.observeCheckinConfirmed();
  }

  /** The learner said their mind wandered: a report of drift in the window they were just in. */
  selfCaught(features: GazeFeatures | null, lessonMs: number, sectionId: string): void {
    this.learner.observeSelfCaught();
    this.label({ thought: "task_unrelated", origin: "self_caught", features, sectionId, recorded: "self_caught" });
    this.markDrift(lessonMs);
  }

  reflected(kind: SupportKind | null, helped: "yes" | "somewhat" | "no" | null): void {
    if (kind !== null && helped !== null) this.learner.observeSupport(kind, HELPED_VALUE[helped]);
  }

  finish(): void {
    this.learner.endSession(this.driftOnsetMs);
  }

  private label({ thought, origin, features, sectionId, recorded }: LabelRequest): void {
    const learned = features !== null && this.learner.observeThought(features, thought, origin);
    this.recorder.record("attention_label", { thought, features, learned }, { sectionId, origin: recorded });
  }

  private markDrift(lessonMs: number): void {
    this.driftOnsetMs ??= lessonMs;
  }
}
