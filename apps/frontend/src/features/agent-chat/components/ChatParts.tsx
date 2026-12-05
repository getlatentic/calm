import { CheckIcon, CircleAlertIcon, CopyIcon, ExternalLinkIcon, RotateCcwIcon, SquareIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { Elapsed, WorkLog } from "@/features/content-chat/LiveWork";
import type { ProgressLine } from "@/features/content-chat/useProgressLines";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { Badge } from "@/shared/components/ui/badge";
import { MutedText } from "@/shared/components/ui/Text";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import { endedFacts, madeStateText, workBar } from "../lib/cardFacts";
import type { DraftEnd } from "../lib/chatPhase";
import { heldAsOne } from "../lib/heldMessages";
import {
  Disclosure,
  FailureBox,
  FailureReference,
  FailureText,
  HeldCancelButton,
  HeldItem,
  HeldList,
  MadeHeaderLayout,
  MadeStatus,
  MadeTitle,
  MadeToolbar,
  NoticeActions,
  NoticeBody,
  NoticeHeading,
  NoticeIcon,
  NoticeLayout,
  WorkCard,
  WorkDetails,
  WorkProgressBar,
  WorkTitle,
} from "./ChatCards";
import { AgentMessage, TeacherMessage } from "./Messages";

/** How far the agent has come, as a share of what it writes; none when the agent does not say. */
export type WorkProgress = { done: number; total: number } | null;

/**
 * The agent at work, in a teacher's terms: what it is making, how far it has come, and for how
 * long. What it thought and did is folded under Show details.
 */
export function WorkingMessage({ title, lines, progress }: { title: string; lines: ProgressLine[]; progress: WorkProgress }) {
  const [open, setOpen] = useState(false);
  const bar = workBar(progress);
  const hasLines = lines.length > 0;
  const toggle = () => setOpen((wasOpen) => !wasOpen);
  return (
    <AgentMessage part="steps">
      <WorkCard>
        <WorkTitle title={title}>
          <Elapsed />
        </WorkTitle>
        {bar && <WorkProgressBar title={title} {...bar} />}
        {hasLines && (
          <>
            <Disclosure open={open} onToggle={toggle} show="Show details" hide="Hide details" />
            {open && (
              <WorkDetails>
                <WorkLog events={lines} />
              </WorkDetails>
            )}
          </>
        )}
      </WorkCard>
    </AgentMessage>
  );
}

/** The technical reason, for a report: small and soft, with a way to copy it. */
function FailureDetails({ detail, reference }: { detail: string; reference: string | null }) {
  const [copied, setCopied] = useState(false);
  const copyLabel = copied ? "Copied" : "Copy details";
  const CopyStateIcon = copied ? CheckIcon : CopyIcon;
  const copy = () => {
    void navigator.clipboard
      ?.writeText(reference ? `${detail}\n${reference}` : detail)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <FailureBox>
      <FailureText>{detail}</FailureText>
      {reference && <FailureReference>{reference}</FailureReference>}
      <Button
        variant="ghost"
        size="icon-xs"
        className="absolute top-1.5 right-1.5 text-muted-foreground"
        aria-label={copyLabel}
        onClick={copy}
      >
        <CopyStateIcon aria-hidden="true" />
      </Button>
    </FailureBox>
  );
}

/** What a chat makes, for its words: "plan" is written, "slides" are made. */
export type Making = { noun: string; verb: "write" | "make"; doing: string };

const ENDED_ICON: Record<DraftEnd, ReactNode> = {
  failed: <CircleAlertIcon className="size-4" />,
  stopped: <SquareIcon className="size-3 fill-current" />,
};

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
  const { failed, role, tone, title } = endedFacts(ended, making);
  const showsDetails = failed && open;
  const toggle = () => setOpen((wasOpen) => !wasOpen);
  return (
    <NoticeLayout part={ended} role={role}>
      <NoticeIcon tone={tone}>{ENDED_ICON[ended]}</NoticeIcon>
      <NoticeBody>
        <NoticeHeading title={title} note="No draft was saved." />
        <NoticeActions>
          <Button size="sm" onClick={onRetry}>
            <RotateCcwIcon aria-hidden="true" />
            Try again
          </Button>
          {failed && <Disclosure open={open} onToggle={toggle} show="Details" hide="Hide details" />}
        </NoticeActions>
        {showsDetails && <FailureDetails detail={detail} reference={reference} />}
      </NoticeBody>
    </NoticeLayout>
  );
}

/** What she typed while it was written: queued until it is, each one hers to take back. */
export function HeldMessages({ held, making, onCancel }: { held: string[]; making: Making; onCancel: (index: number) => void }) {
  if (held.length === 0) return null;
  return (
    <HeldList>
      {held.map((text, index) => (
        <HeldItem key={`${index}-${text}`}>
          <TeacherMessage>{text}</TeacherMessage>
          <MutedText size="xs">
            Queued · sends when the {making.noun} is ready · <HeldCancelButton onCancel={() => onCancel(index)} />
          </MutedText>
        </HeldItem>
      ))}
    </HeldList>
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
  const send = () => {
    onHold(text.trim());
    setText("");
  };
  const composer = {
    value: text,
    onChange: setText,
    onSend: send,
    placeholder: "Ask for a change",
    label: "Ask for a change",
    working: { onStop, isStopping },
    hint: `Will send when the ${making.noun} is ready`,
    testId: "chat-hold",
  };
  return <ChatComposer {...composer} />;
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
  const conversation = {
    contentId,
    open: true,
    highlight: null,
    onSent,
    heldComment: comment,
    onHeldCommentTaken: onHeldSent,
  };
  return <ContentConversation {...conversation} />;
}

/** Where Approve stands for what was made: its words, whether it can be pressed, and what it does. */
export type MadeApproval = {
  approved: boolean;
  label: string;
  canApprove: boolean;
  isApproving: boolean;
  onApprove: () => void;
};

function ApproveControl({ approval }: { approval: MadeApproval }) {
  const { approved, label, isApproving, canApprove, onApprove } = approval;
  const cannotApprove = !canApprove;
  if (approved) return <Badge variant="success">Approved</Badge>;
  return (
    <Button size="sm" isLoading={isApproving} disabled={cannotApprove} onClick={onApprove} data-testid="made-approve">
      {label}
    </Button>
  );
}

/**
 * The head of what was made, beside the chat: its title and state, a way to open it on its own
 * page, and Approve, the one primary action, where she reads it.
 */
export function MadeHeader({ title, approval, openHref }: { title: ReactNode; approval: MadeApproval; openHref: string }) {
  const stateText = madeStateText(approval.approved);
  return (
    <MadeHeaderLayout>
      <MadeTitle>{title}</MadeTitle>
      <MadeToolbar>
        <MadeStatus>{stateText}</MadeStatus>
        <Link href={openHref} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ExternalLinkIcon aria-hidden="true" />
          Full page
        </Link>
        <ApproveControl approval={approval} />
      </MadeToolbar>
    </MadeHeaderLayout>
  );
}
