import { useEffect, useState } from "react";

import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { Button } from "@/shared/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet";
import { ErrorText } from "@/shared/components/ui/Text";

import type { ChatHighlight } from "./chatApi";

import { ChatPicker } from "./ChatPicker";
import { ChatTranscript } from "./ChatTranscript";
import {
  ComposerDock,
  ConversationLayout,
  PointingBar,
  PointingLabel,
  PointingText,
  SheetBody,
  StopPointingButton,
} from "./ConversationParts";
import { useContentConversation } from "./useContentConversation";

type ContentConversationInput = {
  contentId: string;
  /** A comment sent from a view before this chat was on screen, to deliver once it is. */
  heldComment?: null | ViewComment;
  highlight: ChatHighlight | null;
  onClearHighlight?: () => void;
  onHeldCommentTaken?: () => void;
  /** Called after a message is sent, with what it pointed at. */
  onSent?: (pointed: ChatHighlight | null) => void;
  /** Called when the agent starts or stops work on a message. */
  onWorkingChange?: (working: boolean) => void;
  open: boolean;
};

function PointingNote({ highlight, onClear }: { highlight: ChatHighlight; onClear: (() => void) | undefined }) {
  return (
    <PointingBar>
      <PointingLabel />
      <PointingText>{highlight.selected_text}</PointingText>
      {onClear && <StopPointingButton onClear={onClear} />}
    </PointingBar>
  );
}

type Conversation = ReturnType<typeof useContentConversation>;

function ConversationComposer({ conversation }: { conversation: Conversation }) {
  const { chatId, busy } = conversation;
  const composer = {
    boxRef: conversation.box,
    value: conversation.text,
    onChange: conversation.setText,
    onSend: () => {
      void conversation.submit();
    },
    placeholder: "Ask for a change",
    working: busy && chatId !== null ? { onStop: conversation.halt, isStopping: conversation.stopping } : null,
    hint: busy ? "Will send when the agent is done" : null,
  };
  return <ChatComposer {...composer} />;
}

const noop = () => undefined;

/** The chat with the agent that wrote a piece of content, for a page to hold in its own panel. */
export function ContentConversation({ heldComment = null, onSent = noop, ...props }: ContentConversationInput) {
  const { highlight, onClearHighlight } = props;
  const conversation = useContentConversation({ ...props, heldComment, onSent });
  return (
    <ConversationLayout>
      <ChatPicker
        chats={conversation.chats}
        selected={conversation.chatId}
        starting={conversation.starting}
        onSelect={conversation.select}
        onStart={conversation.startAnother}
      />
      {conversation.chatsFailed && <ErrorText size="xs">The chats could not be read.</ErrorText>}
      <ChatTranscript queued={conversation.queued} transcript={conversation.transcript} />
      {highlight && <PointingNote highlight={highlight} onClear={onClearHighlight} />}
      {conversation.refusal && <ErrorText size="xs">{conversation.refusal}</ErrorText>}
      {/* The composer sits on the surface it is shown on: the card of a panel, or a page's background. */}
      <ComposerDock>
        <ConversationComposer conversation={conversation} />
      </ComposerDock>
    </ConversationLayout>
  );
}

/**
 * A comment a view sends opens the chat sheet, and is held for the conversation to deliver once
 * the sheet has put it on screen.
 */
function useOpenOnComment({
  contentId,
  open,
  setOpen,
  setHeld,
}: {
  contentId: string;
  open: boolean;
  setHeld: (comment: ViewComment) => void;
  setOpen: (open: boolean) => void;
}) {
  useEffect(() => {
    const onComment = (event: Event) => {
      const comment = (event as CustomEvent<ViewComment>).detail;
      if (comment.contentId !== contentId) {
        return;
      }
      comment.taken = true;
      if (!open) {
        setHeld(comment);
      }
      setOpen(true);
    };
    window.addEventListener(COMMENT_EVENT, onComment);
    return () => window.removeEventListener(COMMENT_EVENT, onComment);
  }, [contentId, open, setOpen, setHeld]);
}

/**
 * A button that opens the chats about one piece of content, for any type of content. A page that
 * lets the teacher select part of the content passes it as `highlight`, which goes with the
 * next message and is cleared by `onSent`.
 */
export function ContentChat({
  contentId,
  highlight = null,
  onSent = noop,
}: {
  contentId: string;
  highlight?: ChatHighlight | null;
  onSent?: () => void;
}) {
  const [open, setOpen] = useState(false);
  // The sheet's conversation is not mounted while it is closed, so a comment that opens it is
  // held here and handed to the conversation once it is on screen.
  const [held, setHeld] = useState<null | ViewComment>(null);
  useOpenOnComment({ contentId, open, setOpen, setHeld });
  const conversation = {
    contentId,
    open,
    highlight,
    onSent,
    heldComment: held,
    onHeldCommentTaken: () => setHeld(null),
  };
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Chat with the agent
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          className="gap-0 data-[side=right]:w-[560px] data-[side=right]:max-w-[94vw] data-[side=right]:sm:max-w-[94vw]"
          side="right"
        >
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle className="text-xs font-semibold tracking-[0.16em] text-muted-foreground/70 uppercase">
              Chat
            </SheetTitle>
          </SheetHeader>
          <SheetBody>
            <ContentConversation {...conversation} />
          </SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
