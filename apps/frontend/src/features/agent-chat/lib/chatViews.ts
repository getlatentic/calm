import type { ChatPhase } from "./chatPhase";

const isEnded = (phase: ChatPhase): boolean => phase === "stopped" || phase === "failed";

/** What the pane says while there is nothing to read in it. */
type EmptyPane = { description: string; kind: "empty"; title: string };

export type MaterialPaneView<Item, Made> = EmptyPane | { item: Item; kind: "made"; made: Made };

/** The material beside the chat: once made, the material; until then, where it will show. */
export function materialPaneView<Item, Made>({
  phase,
  label,
  item,
  made,
}: {
  item: Item | null | undefined;
  label: string;
  made: Made | null | undefined;
  phase: ChatPhase;
}): MaterialPaneView<Item, Made> {
  if (phase === "done" && item && made) {
    return { kind: "made", item, made };
  }
  if (isEnded(phase)) {
    return { kind: "empty", title: "Nothing saved", description: "Try again from the chat." };
  }
  return {
    kind: "empty",
    title: `No ${label.toLowerCase()} yet`,
    description: phase === "writing" ? "The agent is at work." : `${label} will appear here once made.`,
  };
}

/** What the made material's header needs: the approve button's words and reach, and where to open it in full. */
export function madeHeaderFacts(label: string, made: { id: string; read_only: boolean }) {
  return {
    approveLabel: `Approve ${label.toLowerCase()}`,
    canApprove: !made.read_only,
    openHref: `/app/content/${encodeURIComponent(made.id)}`,
  };
}

export type PlanPaneView<Plan> = EmptyPane | { kind: "made"; plan: Plan } | { kind: "writing" };

/** The plan beside the chat: filling in as it is written, then the plan itself. */
export function planPaneView<Plan>(phase: ChatPhase, plan: null | Plan | undefined): PlanPaneView<Plan> {
  if (phase === "writing") {
    return { kind: "writing" };
  }
  if (phase === "done" && plan) {
    return { kind: "made", plan };
  }
  if (isEnded(phase)) {
    return { kind: "empty", title: "No plan saved", description: "Try again from the chat." };
  }
  return { kind: "empty", title: "The plan will show here", description: "It fills in as the agent writes it." };
}

/** What the phone's pane tab says beside its name: how what the chat makes stands. */
export function paneStatus(phase: ChatPhase, approved: boolean, writingWord: string): null | string {
  if (phase === "writing") {
    return writingWord;
  }
  if (phase !== "done") {
    return null;
  }
  return approved ? "Approved" : "Draft";
}

/** What a made-card says: approved, or a draft to read where the pane shows. */
export function madeCardStatus(approved: boolean, paneIsATab: boolean): string {
  if (approved) {
    return "Approved";
  }
  return paneIsATab ? "Draft" : "Draft · read it on the right, then approve";
}

/** Where she talks to the agent: nowhere yet, the made content's own chat, or a box that queues her words. */
export type ComposerView = { contentId: string; kind: "conversation" } | { kind: "holding" } | { kind: "none" };

export function composerView(phase: ChatPhase, madeId: null | string | undefined): ComposerView {
  if (phase === "done" && madeId) {
    return { kind: "conversation", contentId: madeId };
  }
  if (phase === "writing") {
    return { kind: "holding" };
  }
  return { kind: "none" };
}
