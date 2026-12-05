import { useCallback, useState } from "react";

import type { ChatHighlight } from "@/features/content-chat/chatApi";

import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";
import { OPEN_AGENT_EVENT } from "@/shared/components/workspace/RightPanel";

import { useTextSelection } from "./useTextSelection";

/** What the teacher is doing on a plan's page: editing, withdrawing, or pointing the agent at text. */
export function usePlanInteraction(contentId: string) {
  const { selection, rect, clear, hideBubble } = useTextSelection();
  const [editing, setEditing] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [revising, setRevising] = useState(false);
  // The step the teacher pointed at, while the agent changes it.
  const [pointedStep, setPointedStep] = useState<null | string>(null);

  const agentWorking = useCallback((working: boolean) => {
    setRevising(working);
    if (!working) {
      setPointedStep(null);
    }
  }, []);

  const messageSent = (pointed: ChatHighlight | null) => {
    clear();
    setPointedStep(pointed?.step_id ?? null);
  };

  const askAboutSelection = (text: string) => {
    if (!selection) {
      return;
    }
    const comment: ViewComment = { contentId, text, highlight: selection };
    window.dispatchEvent(new Event(OPEN_AGENT_EVENT));
    window.dispatchEvent(new CustomEvent(COMMENT_EVENT, { detail: comment }));
    setPointedStep(selection.step_id ?? null);
    clear();
  };

  const editSelection = () => {
    clear();
    setEditing(true);
  };

  return {
    selection,
    selectionRect: rect,
    clearSelection: clear,
    hideBubble,
    editing,
    startEditing: () => setEditing(true),
    stopEditing: () => setEditing(false),
    withdrawing,
    startWithdrawing: () => setWithdrawing(true),
    stopWithdrawing: () => setWithdrawing(false),
    revisingStepId: revising ? pointedStep : null,
    agentWorking,
    messageSent,
    askAboutSelection,
    editSelection,
  };
}
