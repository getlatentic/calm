import { CheckIcon, ClipboardListIcon } from "lucide-react";

import { deliverComment } from "@/features/mcp-app/viewMessage";
import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { RestingComposer } from "@/shared/components/chat/ChatComposer";
import { Button } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { usePlanChat } from "../hooks/usePlanChat";
import { failureText } from "../lib/failureText";
import { planHeldLine, planReadyLine } from "../lib/planReady";
import { useShowPane } from "./ChatLayout";
import { EndedCard, HeldMessages, HoldingComposer, MadeConversation, WorkingMessage, type Making } from "./ChatParts";
import { AgentMessage, TeacherMessage } from "./Messages";

type PlanChat = ReturnType<typeof usePlanChat>;

const SUGGESTIONS = ["Make it shorter", "Add a group activity", "Use simpler words for the class"];

/** What the plan chat makes, in the words its messages use. */
export const PLAN: Making = { noun: "plan", verb: "write", doing: "writing" };

/**
 * The plan, once written: what it holds, and what she might change. It is read and approved where
 * it is shown: beside the chat, or on a phone behind the Plan tab this card opens.
 */
function PlanReady({ chat }: { chat: PlanChat }) {
  const showPane = useShowPane();
  const plan = chat.plan;
  if (!plan) return null;
  return (
    <AgentMessage part="ready">
      {chat.wrote ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CheckIcon aria-hidden="true" className="size-3.5" /> Wrote the plan
        </p>
      ) : null}
      <p>{chat.wrote ? planReadyLine(plan.session_plan) : planHeldLine(plan.session_plan)}</p>
      <div data-testid="plan-card" className="flex items-center gap-3 rounded-xl border bg-card p-3">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
          <ClipboardListIcon className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Lesson plan</span>
          <span className="block text-xs text-muted-foreground">
            {chat.approved ? "Approved" : showPane ? "Draft" : "Draft · read it on the right, then approve"}
          </span>
        </span>
        {showPane ? (
          <Button size="sm" onClick={showPane}>
            {chat.approved ? "View plan" : "Review plan"}
          </Button>
        ) : null}
      </div>
      {chat.approved ? null : (
        <div className="flex flex-wrap gap-1.5" aria-label="Ask for a change">
          {SUGGESTIONS.map((text) => (
            <Button
              key={text}
              variant="outline"
              size="sm"
              className="rounded-full"
              onClick={() => deliverComment({ contentId: plan.plan_id, text, highlight: null })}
            >
              {text}
            </Button>
          ))}
        </div>
      )}
    </AgentMessage>
  );
}

/** The agent's first word: which lesson it understood, from the scheme of work. */
function Understood({ chat }: { chat: PlanChat }) {
  if (!chat.lesson) return null;
  return (
    <AgentMessage part="intro">
      <p>
        {chat.phase === "done" ? "This is the plan for " : "I'll plan "}
        <b>{chat.lesson.title}</b>, Week {chat.lesson.week} of your scheme of work.
      </p>
      {chat.phase === "writing" ? (
        <p className="text-xs text-muted-foreground">
          Not this lesson?{" "}
          <Link href="/app/home" className="text-primary hover:underline">
            Choose another
          </Link>
        </p>
      ) : null}
    </AgentMessage>
  );
}

/**
 * A lesson's chat about its plan, top to bottom: what she asked, the lesson the agent understood,
 * the agent at work, then the plan to read; changes carry on in the plan's own chat.
 */
export function PlanThread({ chat }: { chat: PlanChat }) {
  return (
    <div className="flex flex-col gap-4">
      <TeacherMessage>{chat.askedText ?? (chat.lesson ? `Plan ${chat.lesson.title}` : "Plan this lesson")}</TeacherMessage>
      <Understood chat={chat} />
      {chat.phase === "writing" ? <WorkingMessage title="Writing the plan" lines={chat.lines} progress={chat.progress} /> : null}
      {chat.phase === "stopped" || chat.phase === "failed" ? (
        <EndedCard
          ended={chat.phase}
          making={PLAN}
          detail={failureText(parseGenerateError(chat.failure))}
          reference={chat.reference}
          onRetry={chat.startDraft}
        />
      ) : null}
      {chat.phase === "idle" && !chat.isLoading ? (
        <AgentMessage part="offer">
          <p>Shall I write the plan from the scheme of work? You read and approve it before anything else is made.</p>
          <div>
            <Button size="sm" onClick={chat.startDraft}>
              Write the plan
            </Button>
          </div>
        </AgentMessage>
      ) : null}
      {chat.phase === "done" ? <PlanReady chat={chat} /> : <HeldMessages held={chat.held} making={PLAN} onCancel={chat.unhold} />}
    </div>
  );
}

/** Where she talks to the agent: the plan's own chat once it is written; while it is, a box that queues her words. */
export function PlanComposer({ chat }: { chat: PlanChat }) {
  if (chat.phase === "done" && chat.plan) {
    return <MadeConversation contentId={chat.plan.plan_id} held={chat.held} onSent={chat.chatted} onHeldSent={chat.heldSent} />;
  }
  if (chat.phase === "writing") {
    return <HoldingComposer onHold={chat.hold} onStop={chat.stopDraft} isStopping={chat.isStopping} making={PLAN} />;
  }
  return <RestingComposer hint="Ask for changes once the plan is written" />;
}
