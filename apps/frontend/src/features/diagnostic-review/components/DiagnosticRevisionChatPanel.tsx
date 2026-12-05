import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Textarea } from "@/shared/components/ui/textarea";

import { DiagnosticRevisionTurn } from "../types";
import { ChatFooter, ChatHeader, RevisionHistory } from "./RevisionChatParts";

type DiagnosticRevisionChatPanelProps = {
  canSubmit: boolean;
  hasError: boolean;
  isSubmitting: boolean;
  onSubmit: (instruction: string, onSent: () => void) => void;
  turns: DiagnosticRevisionTurn[];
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
          className="p-2"
          placeholder="e.g. Make question 2 harder and add an item on perimeter"
          rows={2}
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
        />
        <ChatFooter error={hasError}>
          <Button
            disabled={cannotSend}
            isLoading={isSubmitting}
            size="sm"
            onClick={submit}
          >
            Send revision
          </Button>
        </ChatFooter>
      </CardContent>
    </Card>
  );
}
