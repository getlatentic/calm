import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Textarea } from "@/shared/components/ui/textarea";

import { DiagnosticRevisionTurn } from "../types";
import { ChatFooter, ChatHeader, RevisionHistory } from "./RevisionChatParts";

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

  const isBlank = instruction.trim() === "";
  const cannotSend = !canSubmit || isBlank;

  const submit = () => {
    if (cannotSend) return;
    onSubmit(instruction.trim(), () => setInstruction(""));
  };

  return (
    <Card as="section" className="[--card-spacing:--spacing(5)]">
      <CardContent className="space-y-4">
        <ChatHeader turnCount={turns.length} />
        <RevisionHistory turns={turns} />
        <Textarea
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          rows={2}
          placeholder="e.g. Make question 2 harder and add an item on perimeter"
          className="p-2"
        />
        <ChatFooter error={hasError}>
          <Button
            size="sm"
            onClick={submit}
            isLoading={isSubmitting}
            disabled={cannotSend}
          >
            Send revision
          </Button>
        </ChatFooter>
      </CardContent>
    </Card>
  );
}
