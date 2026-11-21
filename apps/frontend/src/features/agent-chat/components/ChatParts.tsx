import { ArrowUpIcon, CheckIcon, ChevronDownIcon, CircleAlertIcon, CopyIcon, RotateCcwIcon, SquareIcon } from "lucide-react";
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

/** The technical reason, for a report: small and soft, with a way to copy it. */
function FailureDetails({ detail, reference }: { detail: string; reference: string | null }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(reference ? `${detail}\n${reference}` : detail)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <div className="group/details relative rounded-lg border border-border/60 bg-muted/60 px-3 py-2.5 pr-10">
      <p className="font-mono text-[12px]/[1.6] break-words text-foreground/75">{detail}</p>
      {reference ? <p className="mt-1.5 font-mono text-[11px] text-muted-foreground">{reference}</p> : null}
      <Button
        variant="ghost"
        size="icon-xs"
        className="absolute top-1.5 right-1.5 text-muted-foreground"
        aria-label={copied ? "Copied" : "Copy details"}
        onClick={copy}
      >
        {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
      </Button>
    </div>
  );
}

/**
 * A draft that failed: a soft mark, what happened in plain words, Try again, and the technical
 * reason behind a quiet text toggle. Everything after the mark lines up on one edge.
 */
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
    <div data-chat="failed" role="alert" className="flex gap-3 rounded-xl border bg-card p-3.5 text-sm shadow-xs">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
        <CircleAlertIcon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <div>
          <p className="font-semibold">I couldn't finish the {what}</p>
          <p className="text-muted-foreground">Nothing was saved. Try again in a moment.</p>
        </div>
        <div className="flex items-center gap-4">
          <Button size="sm" onClick={onRetry}>
            <RotateCcwIcon aria-hidden="true" />
            Try again
          </Button>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            {open ? "Hide details" : "Details"}
            <ChevronDownIcon aria-hidden="true" className={open ? "size-3.5 rotate-180 transition-transform" : "size-3.5 transition-transform"} />
          </button>
        </div>
        {open ? <FailureDetails detail={detail} reference={reference} /> : null}
      </div>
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
