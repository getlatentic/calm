import { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { useRevisionChat } from "../hooks/useRevisionChat";
import { useTextSelection } from "../hooks/useTextSelection";
import { RevisionTurnList } from "./RevisionTurnList";

/**
 * Chat-style human-in-the-loop revision: select any part of the plan above to
 * attach it as context, type an instruction, and the model returns a focused
 * revision that replaces the plan in place. The original generation + every turn
 * stay as the conversation history.
 */
export function RevisionChatPanel({ planId }: { planId: string }) {
  const { turns, submit, isSubmitting, hasError, canSubmit } = useRevisionChat(planId);
  const { selection, clear } = useTextSelection();
  const [instruction, setInstruction] = useState("");

  const onSubmit = () => {
    if (!instruction.trim() || !canSubmit) return;
    submit(
      { instruction: instruction.trim(), highlight: selection ?? undefined },
      {
        onSuccess: () => {
          setInstruction("");
          clear();
        },
      }
    );
  };

  return (
    <section className="space-y-4 border-t border-(--line) pt-6">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-(--ink)">Revise with feedback</h3>
        <Badge variant="accent">
          {turns.length} turn{turns.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <p className="text-xs text-(--ink-2)">
        Select any part of the plan above to attach it, then tell the assistant what to change.
      </p>

      <RevisionTurnList turns={turns} />

      {selection ? (
        <div className="flex items-start justify-between gap-2 rounded-lg border border-(--line) bg-(--sunken) p-2 text-xs">
          <span className="line-clamp-2 text-(--ink-2)">
            <span className="font-semibold">Highlighted:</span> {selection.selected_text}
          </span>
          <button
            type="button"
            onClick={clear}
            className="shrink-0 text-(--faint) hover:text-(--danger)"
          >
            clear
          </button>
        </div>
      ) : null}

      <textarea
        value={instruction}
        onChange={(event) => setInstruction(event.target.value)}
        rows={2}
        placeholder="e.g. Make the first objective simpler and shorter"
        className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
      />
      <div className="flex items-center justify-between">
        {hasError ? (
          <p className="text-xs text-(--danger)">Revision failed — please try again.</p>
        ) : (
          <span />
        )}
        <Button
          size="sm"
          onClick={onSubmit}
          isLoading={isSubmitting}
          disabled={!canSubmit || !instruction.trim()}
        >
          Send revision
        </Button>
      </div>
    </section>
  );
}
