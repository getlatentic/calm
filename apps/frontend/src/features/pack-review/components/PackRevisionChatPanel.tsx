import { useState } from "react";

import { Badge } from "@/shared/components/ui/Badge";
import { Button } from "@/shared/components/ui/Button";

import { usePackRevisionChat } from "../hooks/usePackRevisionChat";
import { PackManifest } from "../types";
import { PackRevisionTurnList } from "./PackRevisionTurnList";

type PackRevisionChatPanelProps = {
  artefactId: string;
  onRevised: (manifest: PackManifest) => void;
};

/**
 * Chat-style human-in-the-loop revision for a personalised pack: type an
 * instruction and the model returns a focused revision that replaces the pack in
 * place (and keeps it pending until the teacher approves).
 */
export function PackRevisionChatPanel({
  artefactId,
  onRevised,
}: PackRevisionChatPanelProps) {
  const { turns, submit, isSubmitting, hasError, canSubmit } =
    usePackRevisionChat(artefactId, onRevised);
  const [instruction, setInstruction] = useState("");

  const onSubmit = () => {
    if (!instruction.trim() || !canSubmit) return;
    submit(
      { instruction: instruction.trim() },
      { onSuccess: () => setInstruction("") },
    );
  };

  return (
    <section className="space-y-4 rounded-2xl border border-(--line) bg-(--surface) p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-(--ink)">
          Revise with feedback
        </h3>
        <Badge variant="accent">
          {turns.length} turn{turns.length === 1 ? "" : "s"}
        </Badge>
      </div>
      <p className="text-xs text-(--ink-2)">
        Tell the model what to change; it rewrites the pack while preserving
        every objective.
      </p>

      <PackRevisionTurnList turns={turns} />

      <textarea
        value={instruction}
        onChange={(event) => setInstruction(event.target.value)}
        rows={2}
        placeholder="e.g. Simplify the language in the second section and add one worked example"
        className="w-full rounded-lg border border-(--line) p-2 text-sm outline-none focus:border-accent-deep"
      />
      <div className="flex items-center justify-between">
        {hasError ? (
          <p className="text-xs text-(--danger)">
            Revision failed — please try again.
          </p>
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
