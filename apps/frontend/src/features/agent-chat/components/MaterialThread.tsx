import { CheckIcon, ClipboardCheckIcon, FileTextIcon } from "lucide-react";

import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { RestingComposer } from "@/shared/components/chat/ChatComposer";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { useMaterialChat } from "../hooks/useMaterialChat";
import { lessonChatPath } from "../lib/chatPaths";
import { failureText } from "../lib/failureText";
import { useShowPane } from "./ChatLayout";
import { EndedCard, HeldMessages, HoldingComposer, MadeConversation, WorkingMessage, type Making } from "./ChatParts";
import { AgentMessage, TeacherMessage } from "./Messages";

type MaterialChat = ReturnType<typeof useMaterialChat>;

const makingOf = (chat: MaterialChat): Making => ({ noun: chat.label.toLowerCase(), verb: "make", doing: "making" });

/**
 * Without an approved plan nothing can be made: one card says what must happen first and leads to
 * the plan, and the chat offers nothing else.
 */
function NeedsPlan({ chat }: { chat: MaterialChat }) {
  return (
    <div data-chat="intro" className="flex gap-3 rounded-xl border bg-card p-3.5 text-sm shadow-xs">
      <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
        <ClipboardCheckIcon className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3 pt-0.5">
        <div>
          <p className="font-semibold">Approve the lesson plan first</p>
          <p className="text-muted-foreground">
            The {makingOf(chat).noun} {chat.label.endsWith("s") ? "use" : "uses"} the approved lesson plan
            {chat.lesson ? ` for ${chat.lesson.title}` : ""}.
          </p>
        </div>
        <div>
          <Link href={lessonChatPath(chat.lessonPeriodId)} className={buttonVariants({ size: "sm" })}>
            Review lesson plan
          </Link>
        </div>
      </div>
    </div>
  );
}

/** The agent's first word: what it makes, for which lesson, and from what. */
function Understood({ chat }: { chat: MaterialChat }) {
  if (!chat.lesson) return null;
  const what = makingOf(chat).noun;
  return (
    <AgentMessage part="intro">
      <p>
        {chat.phase === "done" ? `This is the ${what} for ` : `I'll make the ${what} for `}
        <b>{chat.lesson.title}</b>, Week {chat.lesson.week}, from its approved plan.
      </p>
    </AgentMessage>
  );
}

/** The material, once made: what it is, and on a phone the way to read it. It is approved where it is read. */
function MaterialReady({ chat }: { chat: MaterialChat }) {
  const showPane = useShowPane();
  if (!chat.made) return null;
  return (
    <AgentMessage part="ready">
      {chat.wrote ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CheckIcon aria-hidden="true" className="size-3.5" /> Made the {makingOf(chat).noun}
        </p>
      ) : null}
      <div data-testid="material-card" className="flex items-center gap-3 rounded-xl border bg-card p-3">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
          <FileTextIcon className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">{chat.label}</span>
          <span className="block text-xs text-muted-foreground">
            {chat.approved ? "Approved" : showPane ? "Draft" : "Draft · read it on the right, then approve"}
          </span>
        </span>
        {showPane ? (
          <Button size="sm" onClick={showPane}>
            {chat.approved ? "View" : "Review"}
          </Button>
        ) : null}
      </div>
    </AgentMessage>
  );
}

/**
 * A lesson's chat about one material, top to bottom: what she asked, what the agent understood,
 * the agent at work, then the material to read; changes carry on in its own chat.
 */
export function MaterialThread({ chat }: { chat: MaterialChat }) {
  const making = makingOf(chat);
  return (
    <div className="flex flex-col gap-4">
      <TeacherMessage>{chat.askedText ?? `Make the ${making.noun}`}</TeacherMessage>
      {chat.hasPlan ? <Understood chat={chat} /> : <NeedsPlan chat={chat} />}
      {chat.phase === "writing" ? <WorkingMessage title={`Making the ${making.noun}`} lines={chat.lines} progress={null} /> : null}
      {chat.phase === "stopped" || chat.phase === "failed" ? (
        <EndedCard
          ended={chat.phase}
          making={making}
          detail={failureText(parseGenerateError(chat.failure))}
          reference={chat.reference}
          onRetry={chat.start}
        />
      ) : null}
      {chat.phase === "idle" && chat.hasPlan && !chat.isLoading ? (
        <AgentMessage part="offer">
          <p>Shall I make the {making.noun}? You read and approve before learners see anything.</p>
          <div>
            <Button size="sm" onClick={chat.start}>
              Make the {making.noun}
            </Button>
          </div>
        </AgentMessage>
      ) : null}
      {chat.phase === "done" ? <MaterialReady chat={chat} /> : <HeldMessages held={chat.held} making={making} onCancel={chat.unhold} />}
    </div>
  );
}

/** Where she talks to the agent: the material's own chat once it is made; while it is, a box that queues her words. */
export function MaterialComposer({ chat }: { chat: MaterialChat }) {
  const making = makingOf(chat);
  if (!chat.hasPlan) return null;
  if (chat.phase === "done" && chat.made) {
    return <MadeConversation contentId={chat.made.id} held={chat.held} onSent={chat.chatted} onHeldSent={chat.heldSent} />;
  }
  if (chat.phase === "writing") {
    return <HoldingComposer onHold={chat.hold} onStop={chat.stop} isStopping={chat.isStopping} making={making} />;
  }
  return <RestingComposer hint={`Ask for changes once the ${making.noun} ${chat.label.endsWith("s") ? "are" : "is"} made`} />;
}
