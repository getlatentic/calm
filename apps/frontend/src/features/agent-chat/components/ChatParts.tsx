import { CheckIcon, ChevronDownIcon, CircleAlertIcon, CopyIcon, ExternalLinkIcon, RotateCcwIcon, SquareIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { Elapsed, WorkLog } from "@/features/content-chat/LiveWork";
import type { ProgressLine } from "@/features/content-chat/useProgressLines";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { DraftEnd } from "../lib/chatPhase";
import { heldAsOne } from "../lib/heldMessages";
import { AgentMessage, TeacherMessage } from "./Messages";

/** A small text toggle for something folded away, such as the agent's log or a failure's reason. */
function Disclosure({ open, onToggle, show, hide }: { open: boolean; onToggle: () => void; show: string; hide: string }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      className="inline-flex items-center gap-1 self-start rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      {open ? hide : show}
      <ChevronDownIcon aria-hidden="true" className={open ? "size-3.5 rotate-180 transition-transform" : "size-3.5 transition-transform"} />
    </button>
  );
}

/** How far the agent has come, as a share of what it writes; none when the agent does not say. */
export type WorkProgress = { done: number; total: number } | null;

/**
 * The agent at work, in a teacher's terms: what it is making, how far it has come, and for how
 * long. What it thought and did is folded under Show details.
 */
export function WorkingMessage({ title, lines, progress }: { title: string; lines: ProgressLine[]; progress: WorkProgress }) {
  const [open, setOpen] = useState(false);
  const share = progress && progress.total > 0 ? Math.min(1, progress.done / progress.total) : null;
  return (
    <AgentMessage part="steps">
      <div className="flex flex-col gap-2.5 rounded-xl border bg-card px-3.5 py-3">
        <p className="flex items-center gap-2 text-sm">
          <span aria-hidden="true" className="size-2 animate-pulse rounded-full bg-primary" />
          <span className="font-medium">{title}</span>
          <span className="ml-auto text-xs text-muted-foreground">
            <Elapsed />
          </span>
        </p>
        {share !== null && progress ? (
          <div className="flex flex-col gap-1.5">
            <div
              role="progressbar"
              aria-label={title}
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
              className="h-1.5 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.max(share * 100, 4)}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">
              {progress.done} of {progress.total} sections written
            </p>
          </div>
        ) : null}
        {lines.length > 0 ? (
          <>
            <Disclosure open={open} onToggle={() => setOpen(!open)} show="Show details" hide="Hide details" />
            {open ? (
              <div className="max-h-72 overflow-y-auto rounded-lg bg-muted/50 px-3 py-2 text-xs">
                <WorkLog events={lines} />
              </div>
            ) : null}
          </>
        ) : null}
      </div>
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
    <div className="relative rounded-lg border border-border/60 bg-muted/60 px-3 py-2.5 pr-10">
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

/** What a chat makes, for its words: "plan" is written, "slides" are made. */
export type Making = { noun: string; verb: "write" | "make"; doing: string };

/**
 * A draft that ended with nothing saved, stopped or failed: one card, the same shape either way,
 * with Try again. A failure also folds its reason away.
 */
export function EndedCard({
  ended,
  making,
  detail,
  reference,
  onRetry,
}: {
  ended: DraftEnd;
  making: Making;
  detail: string;
  reference: string | null;
  onRetry: () => void;
}) {
  const [open, setOpen] = useState(false);
  const failed = ended === "failed";
  return (
    <div
      data-chat={ended}
      role={failed ? "alert" : "status"}
      className="flex gap-3 rounded-xl border bg-card p-3.5 text-sm shadow-xs"
    >
      <span
        aria-hidden="true"
        className={`grid size-7 shrink-0 place-items-center rounded-full ${failed ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}
      >
        {failed ? <CircleAlertIcon className="size-4" /> : <SquareIcon className="size-3 fill-current" />}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <div>
          <p className="font-semibold">
            {failed ? `Couldn't ${making.verb} the ${making.noun}` : `Stopped ${making.doing} the ${making.noun}`}
          </p>
          <p className="text-muted-foreground">No draft was saved.</p>
        </div>
        <div className="flex items-center gap-4">
          <Button size="sm" onClick={onRetry}>
            <RotateCcwIcon aria-hidden="true" />
            Try again
          </Button>
          {failed ? <Disclosure open={open} onToggle={() => setOpen(!open)} show="Details" hide="Hide details" /> : null}
        </div>
        {failed && open ? <FailureDetails detail={detail} reference={reference} /> : null}
      </div>
    </div>
  );
}

/** What she typed while it was written: queued until it is, each one hers to take back. */
export function HeldMessages({ held, making, onCancel }: { held: string[]; making: Making; onCancel: (index: number) => void }) {
  if (held.length === 0) return null;
  return (
    <div className="flex flex-col items-end gap-3" data-testid="chat-held">
      {held.map((text, index) => (
        <div key={`${index}-${text}`} className="flex max-w-[80%] flex-col items-end gap-1">
          <TeacherMessage>{text}</TeacherMessage>
          <p className="text-xs text-muted-foreground">
            Queued · sends when the {making.noun} is ready ·{" "}
            <button type="button" className="font-medium text-foreground/80 underline-offset-2 hover:underline" onClick={() => onCancel(index)}>
              Cancel
            </button>
          </p>
        </div>
      ))}
    </div>
  );
}

/** While it is written: the composer stops it, and what she types is queued for when it is ready. */
export function HoldingComposer({
  onHold,
  onStop,
  isStopping,
  making,
}: {
  onHold: (text: string) => void;
  onStop: () => void;
  isStopping: boolean;
  making: Making;
}) {
  const [text, setText] = useState("");
  return (
    <ChatComposer
      value={text}
      onChange={setText}
      onSend={() => {
        onHold(text.trim());
        setText("");
      }}
      placeholder="Ask for a change"
      label="Ask for a change"
      working={{ onStop, isStopping }}
      hint={`Will send when the ${making.noun} is ready`}
      testId="chat-hold"
    />
  );
}

/** The chat of what was made, which first sends what she queued while it was written. */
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
 * The head of what was made, beside the chat: its title and state, a way to open it on its own
 * page, and Approve, the one primary action, where she reads it.
 */
export function MadeHeader({
  title,
  approved,
  approveLabel,
  onApprove,
  isApproving,
  canApprove,
  openHref,
}: {
  title: ReactNode;
  approved: boolean;
  approveLabel: string;
  onApprove: () => void;
  isApproving: boolean;
  canApprove: boolean;
  openHref: string;
}) {
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1">
        <h2 className="text-2xl font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{approved ? "Approved" : "Draft · read it, then approve"}</p>
      </div>
      <div className="flex items-center gap-2">
        <Link href={openHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ExternalLinkIcon aria-hidden="true" />
          Open
        </Link>
        {approved ? (
          <Badge variant="success">Approved</Badge>
        ) : (
          <Button size="sm" isLoading={isApproving} disabled={!canApprove} onClick={onApprove} data-testid="made-approve">
            {approveLabel}
          </Button>
        )}
      </div>
    </div>
  );
}
