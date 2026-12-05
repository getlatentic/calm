import type { ReactElement } from "react";

import { CheckIcon, ClipboardCheckIcon, FileTextIcon } from "lucide-react";

import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { useMaterialChat } from "../hooks/useMaterialChat";

import { lessonChatPath } from "../lib/chatPaths";
import { composerView, madeCardStatus } from "../lib/chatViews";
import { failureText } from "../lib/failureText";
import { threadFacts } from "../lib/threadFacts";
import { askedFallback, materialIntroLead, needsPlanNote } from "../lib/threadText";
import {
  DoneNote,
  MadeCard,
  NoticeBody,
  NoticeHeading,
  NoticeIcon,
  NoticeLayout,
  OfferAction,
  ThreadLayout,
} from "./ChatCards";
import { useShowPane } from "./ChatLayout";
import { EndedCard, HeldMessages, HoldingComposer, MadeConversation, type Making, WorkingMessage } from "./ChatParts";
import { AgentMessage, TeacherMessage } from "./Messages";

type MaterialChat = ReturnType<typeof useMaterialChat>;

const makingOf = (chat: MaterialChat): Making => ({ noun: chat.label.toLowerCase(), verb: "make", doing: "making" });

/**
 * Without an approved plan nothing can be made: one card says what must happen first and leads to
 * the plan, and the chat offers nothing else.
 */
function NeedsPlan({ chat }: { chat: MaterialChat }) {
  const note = needsPlanNote(makingOf(chat).noun, chat.label, chat.lesson?.title ?? null);
  return (
    <NoticeLayout part="intro">
      <NoticeIcon tone="accent">
        <ClipboardCheckIcon className="size-4" />
      </NoticeIcon>
      <NoticeBody>
        <NoticeHeading note={note} title="Approve the lesson plan first" />
        <OfferAction>
          <Link className={buttonVariants({ size: "sm" })} href={lessonChatPath(chat.lessonPeriodId)}>
            Review lesson plan
          </Link>
        </OfferAction>
      </NoticeBody>
    </NoticeLayout>
  );
}

/** The agent's first word: what it makes, for which lesson, and from what. */
function Understood({ chat }: { chat: MaterialChat }) {
  if (!chat.lesson) {
    return null;
  }
  const lead = materialIntroLead(chat.phase, makingOf(chat).noun);
  return (
    <AgentMessage part="intro">
      <p>
        {lead}
        <b>{chat.lesson.title}</b>, Week {chat.lesson.week}, from its approved plan.
      </p>
    </AgentMessage>
  );
}

/** The material, once made: what it is, and on a phone the way to read it. It is approved where it is read. */
function MaterialReady({ chat }: { chat: MaterialChat }) {
  const showPane = useShowPane();
  if (!chat.made) {
    return null;
  }
  const paneIsATab = showPane !== null;
  const status = madeCardStatus(chat.approved, paneIsATab);
  const paneButtonLabel = chat.approved ? "View" : "Review";
  return (
    <AgentMessage part="ready">
      {chat.wrote && (
        <DoneNote>
          <CheckIcon aria-hidden="true" className="size-3.5" /> Made the {makingOf(chat).noun}
        </DoneNote>
      )}
      <MadeCard icon={<FileTextIcon className="size-4" />} name={chat.label} status={status} testId="material-card">
        {showPane && (
          <Button size="sm" onClick={showPane}>
            {paneButtonLabel}
          </Button>
        )}
      </MadeCard>
    </AgentMessage>
  );
}

/**
 * A lesson's chat about one material, top to bottom: what she asked, what the agent understood,
 * the agent at work, then the material to read; changes carry on in its own chat.
 */
export function MaterialThread({ chat }: { chat: MaterialChat }) {
  const making = makingOf(chat);
  const facts = threadFacts(chat.phase, chat.hasPlan && !chat.isLoading);
  const asked = askedFallback(chat.askedText, `Make the ${making.noun}`);
  const needsPlan = !chat.hasPlan;
  const workingTitle = `Making the ${making.noun}`;
  const failedDetail = failureText(parseGenerateError(chat.failure));
  return (
    <ThreadLayout>
      <TeacherMessage>{asked}</TeacherMessage>
      {chat.hasPlan && <Understood chat={chat} />}
      {needsPlan && <NeedsPlan chat={chat} />}
      {facts.isWriting && <WorkingMessage lines={chat.lines} progress={null} title={workingTitle} />}
      {facts.ended && (
        <EndedCard
          detail={failedDetail}
          ended={facts.ended}
          making={making}
          reference={chat.reference}
          onRetry={chat.start}
        />
      )}
      {facts.offersStart && (
        <AgentMessage part="offer">
          <p>Shall I make the {making.noun}? You read and approve before learners see anything.</p>
          <OfferAction>
            <Button size="sm" onClick={chat.start}>
              Make the {making.noun}
            </Button>
          </OfferAction>
        </AgentMessage>
      )}
      {facts.isDone && <MaterialReady chat={chat} />}
      {facts.showsHeld && <HeldMessages held={chat.held} making={making} onCancel={chat.unhold} />}
    </ThreadLayout>
  );
}

/** Where she talks to the agent: the material's own chat once it is made; while it is, a box that queues her words. */
export function MaterialComposer({ chat }: { chat: MaterialChat }): null | ReactElement {
  // Without an approved plan nothing is asked, so there is nobody to talk to.
  const view = composerView(chat.hasPlan ? chat.phase : "idle", chat.made?.id);
  switch (view.kind) {
    case "conversation":
      return (
        <MadeConversation
          contentId={view.contentId}
          held={chat.held}
          onHeldSent={chat.heldSent}
          onSent={chat.chatted}
        />
      );
    case "holding":
      return (
        <HoldingComposer isStopping={chat.isStopping} making={makingOf(chat)} onHold={chat.hold} onStop={chat.stop} />
      );
    case "none":
      // Before anything is asked, and after a draft that saved nothing, the card's button is the way on.
      return null;
    default:
      return assertNever(view);
  }
}
