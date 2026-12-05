import type { ChatPhase, DraftEnd } from "./chatPhase";

/** Which blocks of a lesson's chat thread are shown, given where the chat stands. */
export type ThreadFacts = {
  /** How the draft ended when nothing was saved; null otherwise. */
  ended: DraftEnd | null;
  isDone: boolean;
  isWriting: boolean;
  /** The agent offers to start; only when nothing is asked yet and it can be made. */
  offersStart: boolean;
  /** Before the thing is made, what she typed while waiting is listed. */
  showsHeld: boolean;
};

export function threadFacts(phase: ChatPhase, canOffer: boolean): ThreadFacts {
  const ended = phase === "stopped" || phase === "failed" ? phase : null;
  return {
    isWriting: phase === "writing",
    ended,
    offersStart: phase === "idle" && canOffer,
    isDone: phase === "done",
    showsHeld: phase !== "done",
  };
}
