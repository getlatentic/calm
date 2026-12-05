import { CheckIcon, CircleAlertIcon, CopyIcon, ExternalLinkIcon, RotateCcwIcon, SquareIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import type { ProgressLine } from "@/features/content-chat/useProgressLines";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { Elapsed, WorkLog } from "@/features/content-chat/LiveWork";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { MutedText } from "@/shared/components/ui/Text";
import { Link } from "@/shared/router";

import type { DraftEnd } from "../lib/chatPhase";

import { endedFacts, madeStateText, workBar } from "../lib/cardFacts";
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
export type WorkProgress = null | { done: number; total: number };

/**
 * The agent at work, in a teacher's terms: what it is making, how far it has come, and for how
 * long. What it thought and did is folded under Show details.
 */
export function WorkingMessage({
  title,
  lines,
  progress,
}: {
  lines: ProgressLine[];
  progress: WorkProgress;
  title: string;
}) {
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
            <Disclosure hide="Hide details" open={open} show="Show details" onToggle={toggle} />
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
function FailureDetails({ detail, reference }: { detail: string; reference: null | string }) {
  const [copied, setCopied] = useState(false);
  const copyLabel = copied ? "Copied" : "Copy details";
  const CopyStateIcon = copied ? CheckIcon : CopyIcon;
  const copy = () => {
    const { clipboard } = navigator as Partial<Navigator>;
    void clipboard
      ?.writeText(reference ? `${detail}\n${reference}` : detail)
      .then(() => setCopied(true))
      .catch(() => undefined);
  };
  return (
    <FailureBox>
      <FailureText>{detail}</FailureText>
      {reference && <FailureReference>{reference}</FailureReference>}
      <Button
        aria-label={copyLabel}
        className="absolute top-1.5 right-1.5 text-muted-foreground"
        size="icon-xs"
        variant="ghost"
        onClick={copy}
      >
        <CopyStateIcon aria-hidden="true" />
      </Button>
    </FailureBox>
  );
}

/** What a chat makes, for its words: "plan" is written, "slides" are made. */
export type Making = { doing: string; noun: string; verb: "make" | "write" };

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
  detail: string;
  ended: DraftEnd;
  making: Making;
  onRetry: () => void;
  reference: null | string;
}) {
  const [open, setOpen] = useState(false);
  const { failed, role, tone, title } = endedFacts(ended, making);
  const showsDetails = failed && open;
  const toggle = () => setOpen((wasOpen) => !wasOpen);
  return (
    <NoticeLayout part={ended} role={role}>
      <NoticeIcon tone={tone}>{ENDED_ICON[ended]}</NoticeIcon>
      <NoticeBody>
        <NoticeHeading note="No draft was saved." title={title} />
        <NoticeActions>
          <Button size="sm" onClick={onRetry}>
            <RotateCcwIcon aria-hidden="true" />
            Try again
          </Button>
          {failed && <Disclosure hide="Hide details" open={open} show="Details" onToggle={toggle} />}
        </NoticeActions>
        {showsDetails && <FailureDetails detail={detail} reference={reference} />}
      </NoticeBody>
    </NoticeLayout>
  );
}

/** What she typed while it was written: queued until it is, each one hers to take back. */
export function HeldMessages({
  held,
  making,
  onCancel,
}: {
  held: string[];
  making: Making;
  onCancel: (index: number) => void;
}) {
  if (held.length === 0) {
    return null;
  }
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
  isStopping: boolean;
  making: Making;
  onHold: (text: string) => void;
  onStop: () => void;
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
  onHeldSent: () => void;
  onSent: () => void;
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
  canApprove: boolean;
  isApproving: boolean;
  label: string;
  onApprove: () => void;
};

function ApproveControl({ approval }: { approval: MadeApproval }) {
  const { approved, label, isApproving, canApprove, onApprove } = approval;
  const cannotApprove = !canApprove;
  if (approved) {
    return <Badge variant="success">Approved</Badge>;
  }
  return (
    <Button data-testid="made-approve" disabled={cannotApprove} isLoading={isApproving} size="sm" onClick={onApprove}>
      {label}
    </Button>
  );
}

/**
 * The head of what was made, beside the chat: its title and state, a way to open it on its own
 * page, and Approve, the one primary action, where she reads it.
 */
export function MadeHeader({
  title,
  approval,
  openHref,
}: {
  approval: MadeApproval;
  openHref: string;
  title: ReactNode;
}) {
  const stateText = madeStateText(approval.approved);
  return (
    <MadeHeaderLayout>
      <MadeTitle>{title}</MadeTitle>
      <MadeToolbar>
        <MadeStatus>{stateText}</MadeStatus>
        <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href={openHref}>
          <ExternalLinkIcon aria-hidden="true" />
          Full page
        </Link>
        <ApproveControl approval={approval} />
      </MadeToolbar>
    </MadeHeaderLayout>
  );
}
