import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";
import { messageRefusal } from "@/shared/components/chat/messageRefusal";

import { type ChatHighlight, listChats } from "./chatApi";
import { chosenChatId } from "./chatSelection";
import { useChatTranscript } from "./useChatTranscript";
import { useContentChats, useSendMessage, useStartChat, useStopChat } from "./useContentChats";

/** A comment a view of this content sends is a message from the teacher, like one typed in the chat. */
function useViewComments(contentId: string, take: (comment: ViewComment) => void) {
  const takeComment = useEffectEvent(take);
  useEffect(() => {
    const onComment = (event: Event) => {
      const comment = (event as CustomEvent<ViewComment>).detail;
      if (comment.contentId === contentId) {
        takeComment(comment);
      }
    };
    window.addEventListener(COMMENT_EVENT, onComment);
    return () => window.removeEventListener(COMMENT_EVENT, onComment);
  }, [contentId]);
}

/** A comment sent before the chat was on screen, delivered once, when it is. */
function useHeldComment(heldComment: null | ViewComment, take: (comment: ViewComment) => void) {
  const delivered = useRef<null | ViewComment>(null);
  const takeHeld = useEffectEvent(take);
  useEffect(() => {
    if (!heldComment || delivered.current === heldComment) {
      return;
    }
    delivered.current = heldComment;
    takeHeld(heldComment);
  }, [heldComment]);
}

type CommentInputs = {
  contentId: string;
  deliver: (message: string, pointed: ChatHighlight | null, baseVersion?: null | number) => Promise<void>;
  heldComment: null | ViewComment;
  onHeldCommentTaken?: () => void;
};

/** Comments from the content's views, live or held, go to the chat as the teacher's messages. */
function useCommentDelivery({ contentId, deliver, heldComment, onHeldCommentTaken }: CommentInputs) {
  const sendComment = (comment: ViewComment) => {
    void deliver(comment.text, comment.highlight, comment.baseVersion).catch(() => undefined);
  };
  useViewComments(contentId, sendComment);
  useHeldComment(heldComment, (comment) => {
    onHeldCommentTaken?.();
    sendComment(comment);
  });
}

type ConversationInputs = {
  contentId: string;
  heldComment: null | ViewComment;
  highlight: ChatHighlight | null;
  onHeldCommentTaken?: () => void;
  onSent: (pointed: ChatHighlight | null) => void;
  onWorkingChange?: (working: boolean) => void;
  open: boolean;
};

/** Tells the page when the agent starts or stops work on a message. */
function useWorkingChange(working: boolean, onWorkingChange: ((working: boolean) => void) | undefined) {
  useEffect(() => {
    onWorkingChange?.(working);
  }, [working, onWorkingChange]);
}

type Delivery = {
  chosen: null | string;
  contentId: string;
  queue: { addQueued: (text: string) => void; dropQueued: (text: string) => void };
  setChosen: (chatId: string) => void;
};

/** How a message gets to the chat that is open, or to a new one when the content has none. */
function useDelivery({ contentId, chosen, setChosen, queue }: Delivery) {
  const queryClient = useQueryClient();
  const start = useStartChat(contentId);
  const send = useSendMessage(contentId);

  const deliver = async (message: string, pointed: ChatHighlight | null, baseVersion: null | number = null) => {
    queue.addQueued(message);
    try {
      const known = await queryClient.ensureQueryData({
        queryKey: ["contentChats", contentId],
        queryFn: () => listChats(contentId),
      });
      let target = chosenChatId(chosen, known);
      if (target === null) {
        const started = await start.mutateAsync(undefined);
        target = started.chat_id;
      }
      setChosen(target);
      await send.mutateAsync({ chatId: target, text: message, highlight: pointed, baseVersion });
    } catch (error) {
      queue.dropQueued(message);
      throw error;
    }
  };
  const startAnother = () => start.mutate(undefined, { onSuccess: (chat) => setChosen(chat.chat_id) });
  return { deliver, startAnother, starting: start.isPending, refusal: messageRefusal(send.error ?? start.error) };
}

type Composer = {
  deliver: (message: string, pointed: ChatHighlight | null) => Promise<void>;
  highlight: ChatHighlight | null;
  onSent: (pointed: ChatHighlight | null) => void;
};

/** What is typed into the message box, and sending it; the words come back when the send fails. */
function useComposer({ highlight, deliver, onSent }: Composer) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);

  // Pointing at words in the plan starts a message about them.
  useEffect(() => {
    if (highlight) {
      box.current?.focus();
    }
  }, [highlight]);

  const submit = async () => {
    const message = text.trim();
    if (!message) {
      return;
    }
    setText("");
    try {
      await deliver(message, highlight);
      onSent(highlight);
    } catch {
      setText(message);
    }
  };
  return { text, setText, box, submit };
}

/**
 * The chat with the agent that wrote a piece of content: which chat is shown, what is typed, the
 * transcript, and how a message gets to the agent, starting a chat when the content has none.
 */
export function useContentConversation({
  contentId,
  open,
  highlight,
  onSent,
  onWorkingChange,
  heldComment,
  onHeldCommentTaken,
}: ConversationInputs) {
  const chats = useContentChats(contentId, open);
  const stop = useStopChat(contentId);
  const [chosen, setChosen] = useState<null | string>(null);
  const list = chats.data ?? [];
  const chatId = chosenChatId(chosen, list);
  const { transcript, queued, addQueued, dropQueued, clearQueued } = useChatTranscript(contentId, open ? chatId : null);

  // The chat first shown stays the chat shown when a newer one arrives.
  if (chatId !== null && chosen === null) {
    setChosen(chatId);
  }

  const delivery = useDelivery({ contentId, chosen, setChosen, queue: { addQueued, dropQueued } });
  const composer = useComposer({ highlight, deliver: delivery.deliver, onSent });
  useCommentDelivery({ contentId, deliver: delivery.deliver, heldComment, onHeldCommentTaken });
  useWorkingChange(transcript.working, onWorkingChange);

  const halt = () => {
    if (chatId === null) {
      return;
    }
    clearQueued();
    stop.mutate(chatId);
  };

  return {
    chats: list,
    chatsFailed: chats.isError,
    chatId,
    select: setChosen,
    startAnother: delivery.startAnother,
    starting: delivery.starting,
    refusal: delivery.refusal,
    transcript,
    queued,
    ...composer,
    halt,
    stopping: stop.isPending,
    busy: transcript.working || queued.length > 0,
  };
}
