import { useState } from "react";

import { RevisionSummary } from "@calm/react";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Textarea } from "@/shared/components/ui/textarea";

import { DiagnosticRevisionTurn } from "../types";
import { Card, CardContent } from "@/shared/components/ui/card";

type DiagnosticRevisionChatPanelProps = {
  turns: DiagnosticRevisionTurn[];
  onSubmit: (instruction: string, onSent: () => void) => void;
  isSubmitting: boolean;
  hasError: boolean;
  canSubmit: boolean;
};

/**
 * Chat-style human-in-the-loop revision for the MCQ diagnostic: type an
 * instruction (e.g. "make Q2 harder", "add an item on perimeter") and the model
 * rewrites the items in place, preserving objective coverage + valid answer keys.
 */
export function DiagnosticRevisionChatPanel({
  turns,
  onSubmit,
  isSubmitting,
  hasError,
  canSubmit,
}: DiagnosticRevisionChatPanelProps) {
  const [instruction, setInstruction] = useState("");

  const submit = () => {
    if (!instruction.trim() || !canSubmit) return;
    onSubmit(instruction.trim(), () => setInstruction(""));
  };

  return (
    <Card as="section" className="[--card-spacing:--spacing(5)]"><CardContent className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-foreground">Revise with feedback</h3>
        <Badge variant="default">
          {turns.length} turn{turns.length === 1 ? "" : "s"}
        </Badge>
      </div>

      {turns.length === 0 ? (
        <p className="text-xs italic text-muted-foreground/70">No revisions yet — this is the generated diagnostic.</p>
      ) : (
        <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
          {turns.map((turn) => (
            <div key={turn.revision_turn_id} className="space-y-1">
              <div className="rounded-lg bg-accent/40 p-2 text-sm text-foreground">
                {turn.instruction}
              </div>
              <div className="rounded-lg border border-border p-2 text-xs text-muted-foreground">
                <span className="font-semibold text-muted-foreground">Revised:</span>{" "}
                <RevisionSummary
                  text={turn.summary || "Updated the diagnostic."}
                  className="inline"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Textarea
        value={instruction}
        onChange={(event) => setInstruction(event.target.value)}
        rows={2}
        placeholder="e.g. Make question 2 harder and add an item on perimeter"
        className="p-2"
      />
      <div className="flex items-center justify-between">
        {hasError ? (
          <p className="text-xs text-destructive">Revision failed — please try again.</p>
        ) : (
          <span />
        )}
        <Button
          size="sm"
          onClick={submit}
          isLoading={isSubmitting}
          disabled={!canSubmit || !instruction.trim()}
        >
          Send revision
        </Button>
      </div>
    </CardContent></Card>
  );
}
