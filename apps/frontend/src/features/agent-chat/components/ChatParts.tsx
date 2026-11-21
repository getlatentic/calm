import { ArrowUpIcon, SquareIcon } from "lucide-react";
import { useState } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { LiveThread } from "@/features/content-chat/LiveWork";
import type { ProgressLine } from "@/features/content-chat/useProgressLines";
import { Button } from "@/shared/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group";

import type { DraftEnd } from "../lib/chatPhase";
import { heldAsOne } from "../lib/heldMessages";
import { AgentMessage, TeacherMessage } from "./Messages";

/** The agent at work, and the way to stop it. */
export function WorkingMessage({ lines, onStop, isStopping }: { lines: ProgressLine[]; onStop: () => void; isStopping: boolean }) {
  return (
    <AgentMessage part="steps">
      <LiveThread events={lines} />
      <div>
        <Button variant="outline" size="sm" isLoading={isStopping} onClick={onStop} data-testid="chat-stop">
          <SquareIcon aria-hidden="true" className="fill-current" />
          Stop
        </Button>
      </div>
    </AgentMessage>
  );
}

/**
 * A draft that ended without anything made: she stopped it, or it failed, with the technical
 * reason folded away. Either way it can be asked for again.
 */
export function EndedMessage({
  ended,
  what,
  detail,
  onStart,
  startLabel,
}: {
  ended: DraftEnd;
  what: string;
  detail: string;
  onStart: () => void;
  startLabel: string;
}) {
  return (
    <AgentMessage part={ended}>
      {ended === "stopped" ? (
        <p>Stopped. Nothing was saved.</p>
      ) : (
        <>
          <p>I couldn't finish the {what}, and nothing was saved.</p>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none">Details</summary>
            <p className="mt-1 break-words font-mono">{detail}</p>
          </details>
        </>
      )}
      <div>
        <Button size="sm" onClick={onStart}>
          {ended === "stopped" ? startLabel : "Try again"}
        </Button>
      </div>
    </AgentMessage>
  );
}

/** What she typed while it was written, waiting to be sent once it is. */
export function HeldMessages({ held, what }: { held: string[]; what: string }) {
  if (held.length === 0) return null;
  return (
    <div className="flex flex-col items-end gap-1" data-testid="chat-held">
      {held.map((text, index) => (
        <TeacherMessage key={index}>{text}</TeacherMessage>
      ))}
      <p className="text-xs text-muted-foreground">Sent once the {what} is written</p>
    </div>
  );
}

/** While it is written: what she types is held, and sent into its chat once it is there. */
export function HoldingComposer({ onHold, what }: { onHold: (text: string) => void; what: string }) {
  const [text, setText] = useState("");
  const send = () => {
    const message = text.trim();
    if (!message) return;
    onHold(message);
    setText("");
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <InputGroup className="rounded-2xl bg-card">
        <InputGroupTextarea
          aria-label="Ask for a change"
          placeholder={`Ask for a change. It is sent once the ${what} is written.`}
          value={text}
          maxLength={4000}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              send();
            }
          }}
          data-testid="chat-hold"
        />
        <InputGroupAddon align="block-end">
          <InputGroupButton type="submit" variant="default" size="icon-sm" className="ml-auto rounded-lg" aria-label="Send">
            <ArrowUpIcon />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}

/** The chat of what was made, which first sends what she typed while it was written. */
export function MadeConversation({
  contentId,
  held,
  onSent,
  onHeldSent,
}: {
  contentId: string;
  held: string[];
  onSent: () => void;
  onHeldSent: () => void;
}) {
  const comment = held.length > 0 ? { contentId, text: heldAsOne(held), highlight: null } : null;
  return (
    <ContentConversation
      contentId={contentId}
      open
      highlight={null}
      onSent={onSent}
      heldComment={comment}
      onHeldCommentTaken={onHeldSent}
    />
  );
}

/** Before anything is being written: where she can ask instead. `start` is what the chat makes, as a verb phrase. */
export function ComposerHint({ start }: { start: string }) {
  return (
    <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
      Say what you need on Home, or {start} here.
    </p>
  );
}
