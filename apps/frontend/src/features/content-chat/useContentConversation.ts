import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";

import { listChats, type ChatHighlight } from "./chatApi";
import { chosenChatId } from "./chatSelection";
import { useChatTranscript } from "./useChatTranscript";
import { useContentChats, useSendMessage, useStartChat, useStopChat } from "./useContentChats";

/** A comment a view of this content sends is a message from the teacher, like one typed in the chat. */
function useViewComments(contentId: string, take: (comment: ViewComment) => void) {
  const takeComment = useEffectEvent(take);
  useEffect(() => {
    const onComment = (event: Event) => {
      const comment = (event as CustomEvent<ViewComment>).detail;
      if (comment.contentId === contentId) takeComment(comment);
    };
    window.addEventListener(COMMENT_EVENT, onComment);
    return () => window.removeEventListener(COMMENT_EVENT, onComment);
  }, [contentId]);
}

/** A comment sent before the chat was on screen, delivered once, when it is. */
function useHeldComment(heldComment: ViewComment | null, take: (comment: ViewComment) => void) {
  const delivered = useRef<ViewComment | null>(null);
  const takeHeld = useEffectEvent(take);
  useEffect(() => {
    if (!heldComment || delivered.current === heldComment) return;
    delivered.current = heldComment;
    takeHeld(heldComment);
  }, [heldComment]);
}

type ConversationInputs = {
  contentId: string;
  open: boolean;
  highlight: ChatHighlight | null;
  onSent: (pointed: ChatHighlight | null) => void;
  onWorkingChange?: (working: boolean) => void;
  heldComment: ViewComment | null;
  onHeldCommentTaken?: () => void;
};

/** Tells the page when the agent starts or stops work on a message. */
function useWorkingChange(working: boolean, onWorkingChange: ((working: boolean) => void) | undefined) {
  useEffect(() => {
    onWorkingChange?.(working);
  }, [working, onWorkingChange]);
}

type Delivery = {
  contentId: string;
  chosen: string | null;
  setChosen: (chatId: string) => void;
  queue: { addQueued: (text: string) => void; dropQueued: (text: string) => void };
};

/** How a message gets to the chat that is open, or to a new one when the content has none. */
function useDelivery({ contentId, chosen, setChosen, queue }: Delivery) {
  const queryClient = useQueryClient();
  const start = useStartChat(contentId);
  const send = useSendMessage(contentId);

  const deliver = async (message: string, pointed: ChatHighlight | null, baseVersion: number | null = null) => {
    queue.addQueued(message);
    try {
      const known = await queryClient.ensureQueryData({
        queryKey: ["contentChats", contentId],
        queryFn: () => listChats(contentId),
      });
      const target = chosenChatId(chosen, known) ?? (await start.mutateAsync(undefined)).chat_id;
      setChosen(target);
      await send.mutateAsync({ chatId: target, text: message, highlight: pointed, baseVersion });
    } catch (error) {
      queue.dropQueued(message);
      throw error;
    }
  };
  const startAnother = () => start.mutate(undefined, { onSuccess: (chat) => setChosen(chat.chat_id) });
  return { deliver, startAnother, starting: start.isPending, refused: send.isError || start.isError };
}

type Composer = {
  highlight: ChatHighlight | null;
  deliver: (message: string, pointed: ChatHighlight | null) => Promise<void>;
  onSent: (pointed: ChatHighlight | null) => void;
};

/** What is typed into the message box, and sending it; the words come back when the send fails. */
function useComposer({ highlight, deliver, onSent }: Composer) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);

  // Pointing at words in the plan starts a message about them.
  useEffect(() => {
    if (highlight) box.current?.focus();
  }, [highlight]);

  const submit = async () => {
    const message = text.trim();
    if (!message) return;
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
  const [chosen, setChosen] = useState<string | null>(null);
  const list = chats.data ?? [];
  const chatId = chosenChatId(chosen, list);
  const { transcript, queued, addQueued, dropQueued, clearQueued } = useChatTranscript(contentId, open ? chatId : null);

  // The chat first shown stays the chat shown when a newer one arrives.
  if (chatId !== null && chosen === null) setChosen(chatId);

  const delivery = useDelivery({ contentId, chosen, setChosen, queue: { addQueued, dropQueued } });
  const composer = useComposer({ highlight, deliver: delivery.deliver, onSent });
  const sendComment = (comment: ViewComment) => {
    void delivery.deliver(comment.text, comment.highlight, comment.baseVersion).catch(() => undefined);
  };
  useViewComments(contentId, sendComment);
  useHeldComment(heldComment, (comment) => {
    onHeldCommentTaken?.();
    sendComment(comment);
  });
  useWorkingChange(transcript.working, onWorkingChange);

  const halt = () => {
    if (chatId === null) return;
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
    refused: delivery.refused,
    transcript,
    queued,
    ...composer,
    halt,
    stopping: stop.isPending,
    busy: transcript.working || queued.length > 0,
  };
}
