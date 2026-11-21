import { ArrowUpIcon, CheckIcon, ClipboardListIcon, SquareIcon } from "lucide-react";
import { useState } from "react";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { LiveThread } from "@/features/content-chat/LiveWork";
import { deliverComment } from "@/features/mcp-app/viewMessage";
import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { planPath } from "@/features/lesson-plan/lib/planPaths";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/shared/components/ui/input-group";
import { Link } from "@/shared/router";

import type { usePlanChat } from "../hooks/usePlanChat";
import { heldAsOne } from "../lib/heldMessages";
import { planHeldLine, planReadyLine } from "../lib/planReady";
import { AgentMessage, TeacherMessage } from "./Messages";

type PlanChat = ReturnType<typeof usePlanChat>;

const SUGGESTIONS = ["Make it shorter", "Add a group activity", "Use simpler words for the class"];

/** The plan, once written: open it, approve it, and what she might change. */
function PlanReady({ chat }: { chat: PlanChat }) {
  const plan = chat.plan;
  if (!plan) return null;
  return (
    <AgentMessage part="ready">
      {chat.wrote ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CheckIcon aria-hidden="true" className="size-3.5 text-success" /> Wrote the plan
        </p>
      ) : null}
      <p>{chat.wrote ? planReadyLine(plan.session_plan) : planHeldLine(plan.session_plan)}</p>
      <div data-testid="plan-card" className="flex items-center gap-3 rounded-xl border bg-card p-3">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
          <ClipboardListIcon className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">Lesson plan</span>
          <span className="block text-xs text-muted-foreground">{chat.approved ? "Approved" : "Draft"}</span>
        </span>
        <Link href={planPath(plan.plan_id)} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Open
        </Link>
        {chat.approved ? (
          <Badge variant="success">Approved</Badge>
        ) : (
          <Button size="sm" isLoading={chat.isApproving} onClick={() => chat.approve(plan.version_id)}>
            Approve
          </Button>
        )}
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
 * the agent at work, then the plan to open or approve; changes carry on in the plan's own chat.
 */
export function PlanThread({ chat }: { chat: PlanChat }) {
  return (
    <div className="flex flex-col gap-4">
      <TeacherMessage>{chat.askedText ?? (chat.lesson ? `Plan ${chat.lesson.title}` : "Plan this lesson")}</TeacherMessage>
      <Understood chat={chat} />
      {chat.phase === "writing" ? (
        <AgentMessage part="steps">
          <LiveThread events={chat.lines} />
          <div>
            <Button variant="outline" size="sm" isLoading={chat.isStopping} onClick={chat.stopDraft} data-testid="chat-stop">
              <SquareIcon aria-hidden="true" className="fill-current" />
              Stop
            </Button>
          </div>
        </AgentMessage>
      ) : null}
      {chat.phase === "stopped" ? (
        <AgentMessage part="stopped">
          <p>Stopped. Nothing was saved.</p>
          <div>
            <Button size="sm" onClick={chat.startDraft}>
              Write the plan
            </Button>
          </div>
        </AgentMessage>
      ) : null}
      {chat.phase === "failed" ? (
        <AgentMessage part="failed">
          <p>I couldn't finish the plan, and nothing was saved.</p>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer select-none">Details</summary>
            <p className="mt-1 break-words font-mono">{parseGenerateError(chat.failure)}</p>
          </details>
          <div>
            <Button size="sm" onClick={chat.startDraft}>
              Try again
            </Button>
          </div>
        </AgentMessage>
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
      {chat.phase === "done" ? <PlanReady chat={chat} /> : null}
      {chat.phase !== "done" && chat.held.length > 0 ? (
        <div className="flex flex-col items-end gap-1" data-testid="chat-held">
          {chat.held.map((text, index) => (
            <TeacherMessage key={index}>{text}</TeacherMessage>
          ))}
          <p className="text-xs text-muted-foreground">Sent once the plan is written</p>
        </div>
      ) : null}
    </div>
  );
}

/** While the plan is written: what she types is held, and sent into the plan's chat once it is there. */
function HoldingComposer({ chat }: { chat: PlanChat }) {
  const [text, setText] = useState("");
  const send = () => {
    const message = text.trim();
    if (!message) return;
    chat.hold(message);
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
          placeholder="Ask for a change. It is sent once the plan is written."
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

/** Where she talks to the agent: the plan's own chat once it is written; while it is, a box that holds her words. */
export function PlanComposer({ chat }: { chat: PlanChat }) {
  if (chat.phase === "done" && chat.plan) {
    const held = chat.held.length > 0 ? { contentId: chat.plan.plan_id, text: heldAsOne(chat.held), highlight: null } : null;
    return (
      <ContentConversation
        contentId={chat.plan.plan_id}
        open
        highlight={null}
        onSent={() => undefined}
        heldComment={held}
        onHeldCommentTaken={chat.heldSent}
      />
    );
  }
  if (chat.phase === "writing") return <HoldingComposer chat={chat} />;
  return (
    <p className="rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground">
      Say what you need on Home, or write the plan here.
    </p>
  );
}
