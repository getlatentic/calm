import { ArrowUpIcon, ChevronRightIcon, CircleAlertIcon, SquareIcon } from "lucide-react";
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

/** The agent at work. It is stopped from the composer's button, as any chat is. */
export function WorkingMessage({ lines }: { lines: ProgressLine[] }) {
  return (
    <AgentMessage part="steps">
      <LiveThread events={lines} />
    </AgentMessage>
  );
}

/** The technical reason, for a report: folded under a quiet toggle, with a way to copy it. */
function FailureDetails({ detail, reference }: { detail: string; reference: string | null }) {
  const [copied, setCopied] = useState(false);
  const text = reference ? `${detail}\n${reference}` : detail;
  const copy = () => {
    void navigator.clipboard
      ?.writeText(text)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <div className="relative rounded-lg bg-muted py-2.5 pr-16 pl-3 font-mono text-xs/relaxed break-words text-muted-foreground">
      <Button variant="outline" size="xs" className="absolute top-1.5 right-1.5 font-sans" onClick={copy}>
        {copied ? "Copied" : "Copy"}
      </Button>
      <p className="text-foreground/80">{detail}</p>
      {reference ? <p className="mt-1 text-muted-foreground/80">{reference}</p> : null}
    </div>
  );
}

/** A draft that failed: what happened in plain words, a way to try again, and the reason folded away. */
function FailureCard({
  what,
  detail,
  reference,
  onRetry,
}: {
  what: string;
  detail: string;
  reference: string | null;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div data-chat="failed" role="alert" className="flex flex-col gap-2.5 rounded-xl border bg-card px-3.5 py-3 text-sm">
      <div className="flex items-start gap-2.5">
        <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4.5 shrink-0 text-destructive" />
        <div>
          <p className="font-semibold">I couldn't finish the {what}</p>
          <p className="text-muted-foreground">Nothing was saved. Try again in a moment.</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={() => setOpen(!open)} className="text-muted-foreground">
          <ChevronRightIcon aria-hidden="true" className={open ? "rotate-90 transition-transform" : "transition-transform"} />
          Details
        </Button>
      </div>
      {open ? <FailureDetails detail={detail} reference={reference} /> : null}
    </div>
  );
}

/** A draft that ended without anything made: she stopped it, or it failed. Either way it can be asked for again. */
export function EndedMessage({
  ended,
  what,
  detail,
  reference,
  onStart,
  startLabel,
}: {
  ended: DraftEnd;
  what: string;
  detail: string;
  reference: string | null;
  onStart: () => void;
  startLabel: string;
}) {
  if (ended === "failed") return <FailureCard what={what} detail={detail} reference={reference} onRetry={onStart} />;
  return (
    <AgentMessage part="stopped">
      <p className="text-muted-foreground">You stopped the {what}. Nothing was saved.</p>
      <div>
        <Button size="sm" onClick={onStart}>
          {startLabel}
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

/** The composer's round stop button: it stands where Send stands while the agent works. */
function StopButton({ onStop, isStopping, quiet }: { onStop: () => void; isStopping: boolean; quiet: boolean }) {
  return (
    <InputGroupButton
      type="button"
      variant={quiet ? "outline" : "default"}
      size={quiet ? "icon-xs" : "icon-sm"}
      className={quiet ? "rounded-full" : "rounded-full bg-foreground text-background hover:bg-foreground/85"}
      aria-label="Stop"
      disabled={isStopping}
      onClick={onStop}
      data-testid="chat-stop"
    >
      <SquareIcon aria-hidden="true" className="size-2.5 fill-current" />
    </InputGroupButton>
  );
}

/**
 * While it is written: the round button stops it. What she types is held and sent once it is
 * there; with words in the box, Send takes the round button and Stop steps aside, smaller.
 */
export function HoldingComposer({
  onHold,
  onStop,
  isStopping,
  what,
}: {
  onHold: (text: string) => void;
  onStop: () => void;
  isStopping: boolean;
  what: string;
}) {
  const [text, setText] = useState("");
  const typed = text.trim().length > 0;
  const send = () => {
    if (!typed) return;
    onHold(text.trim());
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
          placeholder="Ask for a change"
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
          {typed ? <span className="text-xs text-muted-foreground">Sent once the {what} is written</span> : null}
          <span className="ml-auto flex items-center gap-1.5">
            <StopButton onStop={onStop} isStopping={isStopping} quiet={typed} />
            {typed ? (
              <InputGroupButton type="submit" variant="default" size="icon-sm" className="rounded-full" aria-label="Send">
                <ArrowUpIcon />
              </InputGroupButton>
            ) : null}
          </span>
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

/**
 * Before anything is being written: the box at rest, saying when she can ask. It is read-only
 * rather than disabled, so it keeps the composer's look instead of the kit's faded one.
 */
export function ComposerHint({ hint }: { hint: string }) {
  return (
    <InputGroup className="rounded-2xl bg-card">
      <InputGroupTextarea aria-label="Ask for a change" placeholder={hint} readOnly tabIndex={-1} />
      <InputGroupAddon align="block-end">
        <InputGroupButton
          variant="secondary"
          size="icon-sm"
          className="ml-auto cursor-default rounded-full text-muted-foreground"
          aria-label="Send"
          aria-disabled="true"
        >
          <ArrowUpIcon />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
