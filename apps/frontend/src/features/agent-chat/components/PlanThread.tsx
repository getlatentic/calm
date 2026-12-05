import type { ReactElement } from "react";

import { CheckIcon, ClipboardListIcon } from "lucide-react";

import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { deliverComment } from "@/features/mcp-app/viewMessage";
import { Button } from "@/shared/components/ui/button";
import { MutedText } from "@/shared/components/ui/Text";
import { assertNever } from "@/shared/lib/assertNever";
import { Link } from "@/shared/router";

import type { usePlanChat } from "../hooks/usePlanChat";

import { composerView, madeCardStatus } from "../lib/chatViews";
import { failureText } from "../lib/failureText";
import { planHeldLine, planReadyLine } from "../lib/planReady";
import { threadFacts } from "../lib/threadFacts";
import { askedFallback, planIntroLead } from "../lib/threadText";
import { DoneNote, MadeCard, OfferAction, SuggestionRow, ThreadLayout } from "./ChatCards";
import { useShowPane } from "./ChatLayout";
import { EndedCard, HeldMessages, HoldingComposer, MadeConversation, type Making, WorkingMessage } from "./ChatParts";
import { AgentMessage, TeacherMessage } from "./Messages";

type PlanChat = ReturnType<typeof usePlanChat>;

const SUGGESTIONS = ["Make it shorter", "Add a group activity", "Use simpler words for the class"];

/** What the plan chat makes, in the words its messages use. */
const PLAN: Making = { noun: "plan", verb: "write", doing: "writing" };

/**
 * The plan, once written: what it holds, and what she might change. It is read and approved where
 * it is shown: beside the chat, or on a phone behind the Plan tab this card opens.
 */
function PlanReady({ chat }: { chat: PlanChat }) {
  const showPane = useShowPane();
  const { plan } = chat;
  if (!plan) {
    return null;
  }
  const status = madeCardStatus(chat.approved, showPane !== null);
  const paneButtonLabel = chat.approved ? "View plan" : "Review plan";
  const line = chat.wrote ? planReadyLine(plan.session_plan) : planHeldLine(plan.session_plan);
  const canSuggest = !chat.approved;
  return (
    <AgentMessage part="ready">
      {chat.wrote && (
        <DoneNote>
          <CheckIcon aria-hidden="true" className="size-3.5" /> Wrote the plan
        </DoneNote>
      )}
      <p>{line}</p>
      <MadeCard icon={<ClipboardListIcon className="size-4" />} name="Lesson plan" status={status} testId="plan-card">
        {showPane && (
          <Button size="sm" onClick={showPane}>
            {paneButtonLabel}
          </Button>
        )}
      </MadeCard>
      {canSuggest && (
        <SuggestionRow>
          {SUGGESTIONS.map((text) => (
            <Button
              key={text}
              className="rounded-full"
              size="sm"
              variant="outline"
              onClick={() => deliverComment({ contentId: plan.plan_id, text, highlight: null })}
            >
              {text}
            </Button>
          ))}
        </SuggestionRow>
      )}
    </AgentMessage>
  );
}

/** The agent's first word: which lesson it understood, from the scheme of work. */
function Understood({ chat }: { chat: PlanChat }) {
  if (!chat.lesson) {
    return null;
  }
  const lead = planIntroLead(chat.phase);
  const isWriting = chat.phase === "writing";
  return (
    <AgentMessage part="intro">
      <p>
        {lead}
        <b>{chat.lesson.title}</b>, Week {chat.lesson.week} of your scheme of work.
      </p>
      {isWriting && (
        <MutedText size="xs">
          Not this lesson?{" "}
          <Link className="text-primary hover:underline" href="/app/home">
            Choose another
          </Link>
        </MutedText>
      )}
    </AgentMessage>
  );
}

/**
 * A lesson's chat about its plan, top to bottom: what she asked, the lesson the agent understood,
 * the agent at work, then the plan to read; changes carry on in the plan's own chat.
 */
export function PlanThread({ chat }: { chat: PlanChat }) {
  const facts = threadFacts(chat.phase, !chat.isLoading);
  const asked = askedFallback(chat.askedText, chat.lesson ? `Plan ${chat.lesson.title}` : "Plan this lesson");
  const failedDetail = failureText(parseGenerateError(chat.failure));
  return (
    <ThreadLayout>
      <TeacherMessage>{asked}</TeacherMessage>
      <Understood chat={chat} />
      {facts.isWriting && <WorkingMessage lines={chat.lines} progress={chat.progress} title="Writing the plan" />}
      {facts.ended && (
        <EndedCard
          detail={failedDetail}
          ended={facts.ended}
          making={PLAN}
          reference={chat.reference}
          onRetry={chat.startDraft}
        />
      )}
      {facts.offersStart && (
        <AgentMessage part="offer">
          <p>Shall I write the plan from the scheme of work? You read and approve it before anything else is made.</p>
          <OfferAction>
            <Button size="sm" onClick={chat.startDraft}>
              Write the plan
            </Button>
          </OfferAction>
        </AgentMessage>
      )}
      {facts.isDone && <PlanReady chat={chat} />}
      {facts.showsHeld && <HeldMessages held={chat.held} making={PLAN} onCancel={chat.unhold} />}
    </ThreadLayout>
  );
}

/** Where she talks to the agent: the plan's own chat once it is written; while it is, a box that queues her words. */
export function PlanComposer({ chat }: { chat: PlanChat }): null | ReactElement {
  const view = composerView(chat.phase, chat.plan?.plan_id);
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
      return <HoldingComposer isStopping={chat.isStopping} making={PLAN} onHold={chat.hold} onStop={chat.stopDraft} />;
    case "none":
      // Before anything is asked, and after a draft that saved nothing, the card's button is the way on.
      return null;
    default:
      return assertNever(view);
  }
}
