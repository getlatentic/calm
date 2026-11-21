import { CheckIcon, FileTextIcon } from "lucide-react";

import { parseGenerateError } from "@/features/lesson-plan/lib/generateError";
import { Badge } from "@/shared/components/ui/badge";
import { Button, buttonVariants } from "@/shared/components/ui/button";
import { Link } from "@/shared/router";

import type { useMaterialChat } from "../hooks/useMaterialChat";
import { lessonChatPath } from "../lib/chatPaths";
import { failureText } from "../lib/failureText";
import { ComposerHint, EndedMessage, HeldMessages, HoldingComposer, MadeConversation, WorkingMessage } from "./ChatParts";
import { AgentMessage, TeacherMessage } from "./Messages";

type MaterialChat = ReturnType<typeof useMaterialChat>;

const lower = (label: string) => label.toLowerCase();

/** The agent's first word: what it makes, for which lesson, and from what. */
function Understood({ chat }: { chat: MaterialChat }) {
  if (!chat.lesson) return null;
  const what = lower(chat.label);
  const lesson = (
    <>
      <b>{chat.lesson.title}</b>, Week {chat.lesson.week}
    </>
  );
  if (!chat.hasPlan) {
    return (
      <AgentMessage part="intro">
        <p>I can make the {what} once {lesson} has an approved plan.</p>
        <div>
          <Link href={lessonChatPath(chat.lessonPeriodId)} className={buttonVariants({ size: "sm" })}>
            Go to the plan
          </Link>
        </div>
      </AgentMessage>
    );
  }
  return (
    <AgentMessage part="intro">
      <p>
        {chat.phase === "done" ? `This is the ${what} for ` : `I'll make the ${what} for `}
        {lesson}, from its approved plan.
      </p>
    </AgentMessage>
  );
}

/** The material, once made: open it, approve it, or ask for a change below. */
function MaterialReady({ chat }: { chat: MaterialChat }) {
  const made = chat.made;
  if (!made) return null;
  return (
    <AgentMessage part="ready">
      {chat.wrote ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <CheckIcon aria-hidden="true" className="size-3.5 text-success" /> Made the {lower(chat.label)}
        </p>
      ) : null}
      <p>{chat.approved ? "Approved. Ask below for any change." : "Read, then approve. Ask below for any change."}</p>
      <div data-testid="material-card" className="flex items-center gap-3 rounded-xl border bg-card p-3">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground">
          <FileTextIcon className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-medium">{chat.label}</span>
          <span className="block text-xs text-muted-foreground">{chat.approved ? "Approved" : "Draft"}</span>
        </span>
        <Link href={`/app/content/${encodeURIComponent(made.id)}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
          Open
        </Link>
        {chat.approved ? (
          <Badge variant="success">Approved</Badge>
        ) : (
          <Button size="sm" isLoading={chat.isApproving} onClick={chat.approve} disabled={made.read_only}>
            Approve
          </Button>
        )}
      </div>
    </AgentMessage>
  );
}

/**
 * A lesson's chat about one material, top to bottom: what she asked, what the agent understood,
 * the agent at work, then the material to open or approve; changes carry on in its own chat.
 */
export function MaterialThread({ chat }: { chat: MaterialChat }) {
  const what = lower(chat.label);
  return (
    <div className="flex flex-col gap-4">
      <TeacherMessage>{chat.askedText ?? `Make the ${what}`}</TeacherMessage>
      <Understood chat={chat} />
      {chat.phase === "writing" ? <WorkingMessage lines={chat.lines} /> : null}
      {chat.phase === "stopped" || chat.phase === "failed" ? (
        <EndedMessage
          ended={chat.phase}
          what={what}
          detail={failureText(parseGenerateError(chat.failure))}
          reference={chat.reference}
          onStart={chat.start}
          startLabel={`Make the ${what}`}
        />
      ) : null}
      {chat.phase === "idle" && chat.hasPlan && !chat.isLoading ? (
        <AgentMessage part="offer">
          <p>Shall I make the {what}? You read and approve before learners see anything.</p>
          <div>
            <Button size="sm" onClick={chat.start}>
              Make the {what}
            </Button>
          </div>
        </AgentMessage>
      ) : null}
      {chat.phase === "done" ? <MaterialReady chat={chat} /> : <HeldMessages held={chat.held} what={what} />}
    </div>
  );
}

/** Where she talks to the agent: the material's own chat once it is made; while it is, a box that holds her words. */
export function MaterialComposer({ chat }: { chat: MaterialChat }) {
  const what = lower(chat.label);
  if (chat.phase === "done" && chat.made) {
    return <MadeConversation contentId={chat.made.id} held={chat.held} onSent={chat.chatted} onHeldSent={chat.heldSent} />;
  }
  if (chat.phase === "writing") {
    return <HoldingComposer onHold={chat.hold} onStop={chat.stop} isStopping={chat.isStopping} what={what} />;
  }
  return <ComposerHint hint={`Ask for changes once the ${what} is made`} />;
}
