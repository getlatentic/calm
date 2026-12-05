import type { ApprovedCatalog } from "./catalog";
import type { SupportKind } from "./events";
import type { ItemAnsweredDetail, LessonManifest } from "./lesson";
import type { Decision } from "./policy";
import type { Recorder } from "./recorder";
import type { Intent, Overlay } from "./session-types";
import type { SessionLearning } from "./session-learning";
import { supportOptions, type SupportOption } from "./support";

/** How long the learner must spend in a section for a reread or review to count as enacted. */
export const ENACT_DWELL_MS = 8_000;

/** What the flow needs from the session it belongs to. */
export type FlowHost = {
  readonly recorder: Recorder;
  manifest(): LessonManifest;
  catalog(): ApprovedCatalog;
  readonly learning: SessionLearning;
  sectionId(): string;
  sectionEnteredAtMs(): number;
  overlay(): Overlay | null;
  setOverlay(overlay: Overlay | null): void;
  emit(intent: Intent): void;
  decision(): Decision;
  ranking(): SupportKind[];
}

type PendingStrategy = {
  selectedEventId: string;
  support: SupportKind;
  actionId: string | null;
  sectionId: string | null;
  selectedAtMs: number;
}

/**
 * What happens after a learner reports that their attention drifted: the support options, the
 * choice, whether it was carried out, and the follow-up question about whether it helped.
 */
export class SupportFlow {
  private pending: PendingStrategy | null = null;
  private readonly reflectionOffered = new Set<string>();

  constructor(private readonly host: FlowHost) {}

  open(cause: "awareness" | "self_caught"): void {
    const h = this.host;
    const options = supportOptions(h.manifest(), h.catalog(), { sectionId: h.sectionId(), decision: h.decision(), ranking: h.ranking() });
    h.setOverlay({ kind: "support", options, cause });
  }

  choose(option: SupportOption): void {
    const h = this.host;
    if (h.overlay()?.kind !== "support") return;
    const sectionId = h.sectionId();
    const selected = h.recorder.record("strategy_selected", { support: option.support, actionId: option.actionId, recommended: option.recommended }, { sectionId });
    h.setOverlay(null);
    if (option.support === "noticing") {
      const action = h.manifest().actions.find((a) => a.id === option.actionId);
      h.setOverlay({ kind: "noticing", selectedEventId: selected.eventId, actionId: option.actionId, label: option.title, body: action?.body ?? option.detail });
      return;
    }
    if (option.support === "continue") {
      h.recorder.record("strategy_enacted", { support: "continue", actionId: null, selectedEventId: selected.eventId }, { sectionId });
      return;
    }
    this.pending = { selectedEventId: selected.eventId, support: option.support, actionId: option.actionId, sectionId: option.sectionId, selectedAtMs: h.recorder.elapsedMs() };
    if (option.support === "practice" || option.support === "hint") {
      h.emit({ type: "open_practice", sectionId: option.sectionId, actionId: option.actionId });
    } else if (option.sectionId !== null) {
      h.emit({ type: "navigate", sectionId: option.sectionId, actionId: option.actionId });
    }
  }

  /** The learner has taken the pause the noticing support asks for. */
  completeNoticing(): void {
    const h = this.host;
    const overlay = h.overlay();
    if (overlay?.kind !== "noticing") return;
    h.recorder.record("strategy_enacted", { support: "noticing", actionId: overlay.actionId, selectedEventId: overlay.selectedEventId }, { sectionId: h.sectionId() });
    h.setOverlay(null);
  }

  /** A reread or worked example counts as carried out once the learner has stayed in its section. */
  checkEnactment(elapsed: number): void {
    const h = this.host;
    const p = this.pending;
    if (p === null || (p.support !== "reread_section" && p.support !== "worked_example") || p.sectionId !== h.sectionId()) return;
    if (elapsed - Math.max(p.selectedAtMs, h.sectionEnteredAtMs()) < ENACT_DWELL_MS) return;
    h.recorder.record("strategy_enacted", { support: p.support, actionId: p.actionId, selectedEventId: p.selectedEventId }, { sectionId: h.sectionId() });
    this.pending = null;
  }

  itemAnswered(detail: ItemAnsweredDetail): void {
    const h = this.host;
    const ref = h.manifest().practice.find((p) => p.id === detail.itemId);
    if (ref === undefined) return;
    const follows = this.pending !== null && (this.pending.support === "practice" || this.pending.support === "hint") ? this.pending : null;
    h.recorder.record(
      "item_answered",
      { itemId: detail.itemId, correct: detail.correct, confidence: detail.confidence, responseMs: detail.responseMs, followsEventId: follows?.selectedEventId ?? null },
      { sectionId: ref.sectionId },
    );
    if (follows !== null) {
      h.recorder.record("strategy_enacted", { support: follows.support, actionId: follows.actionId, selectedEventId: follows.selectedEventId }, { sectionId: ref.sectionId });
      this.pending = null;
    }
    this.offerReflection();
  }

  /** After post-action evidence exists (a later answer, or a move to another section), ask once whether the chosen support helped. */
  offerReflection(): void {
    const h = this.host;
    if (h.overlay() !== null) return;
    const wanted = h.decision().recommendations.find((r) => r.kind === "offer_reflection" && r.evidence[0] !== undefined && !this.reflectionOffered.has(r.evidence[0]));
    const enactedId = wanted?.evidence[0];
    if (wanted === undefined || enactedId === undefined) return;
    this.askWhetherHelped(enactedId);
  }

  /**
   * The learner says they have finished the reread or worked example they chose. It counts as
   * carried out now, if the dwell has not already counted it, and they are asked once whether it helped.
   */
  finishStrategy(): void {
    const h = this.host;
    if (h.overlay() !== null) return;
    const p = this.pending;
    if (p !== null && (p.support === "reread_section" || p.support === "worked_example")) {
      const enacted = h.recorder.record("strategy_enacted", { support: p.support, actionId: p.actionId, selectedEventId: p.selectedEventId }, { sectionId: h.sectionId() });
      this.pending = null;
      this.askWhetherHelped(enacted.eventId);
      return;
    }
    const last = [...h.recorder.events].reverse().find((e) => e.kind === "strategy_enacted" && e.payload.support !== "continue");
    if (last !== undefined && !this.reflectionOffered.has(last.eventId)) this.askWhetherHelped(last.eventId);
  }

  private askWhetherHelped(enactedId: string): void {
    const h = this.host;
    this.reflectionOffered.add(enactedId);
    const enacted = h.recorder.events.find((e) => e.eventId === enactedId);
    const label = enacted?.kind === "strategy_enacted" ? h.manifest().actions.find((a) => a.id === enacted.payload.actionId)?.label : undefined;
    const summary = label !== undefined ? `You chose: ${label}.` : "You chose a support option.";
    h.setOverlay({ kind: "reflection", refersToEventId: enactedId, summary });
  }

  submitReflection(helped: "yes" | "somewhat" | "no" | null, text: string | null): void {
    const h = this.host;
    const overlay = h.overlay();
    if (overlay?.kind !== "reflection") return;
    h.recorder.record("reflection", { helped, text: text !== null && text.trim() !== "" ? text.trim() : null, refersToEventId: overlay.refersToEventId }, { sectionId: h.sectionId() });
    const enacted = h.recorder.events.find((e) => e.eventId === overlay.refersToEventId);
    h.learning.reflected(enacted?.kind === "strategy_enacted" ? enacted.payload.support : null, helped);
    h.setOverlay(null);
  }
}
