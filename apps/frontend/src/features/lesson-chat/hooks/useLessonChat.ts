import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useState } from "react";

import { useChatTranscript } from "@/features/content-chat/useChatTranscript";
import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";

import { lessonChatSource } from "../api/lessonChats";
import { effectiveAttached, isAttached, requestOf, toggled, type Attached, type Material } from "../lib/attachments";
import { commentAsMessage } from "../lib/pickedVersion";
import { useSendLessonMessage, useStopLessonChat } from "./useLessonChats";

/**
 * One chat about a lesson: what is said in it, what is attached to the next message, and a way
 * to say something. A version chosen in a page the chat shows is a message like one typed.
 */
export function useLessonChat(
  lessonId: string,
  chatId: string,
  materials: readonly Material[],
  open: Attached | null,
) {
  const queryClient = useQueryClient();
  const { transcript, queued, addQueued, dropQueued, clearQueued } = useChatTranscript(
    lessonId,
    chatId,
    lessonChatSource,
  );
  const send = useSendLessonMessage(lessonId);
  const stop = useStopLessonChat(lessonId);
  // What she picked by hand; none picked follows the material open beside the chat.
  const [picked, setPicked] = useState<Attached[] | null>(null);
  const attached = effectiveAttached(picked, open);

  // A new chat follows the open material again.
  useEffect(() => setPicked(null), [chatId]);

  const say = async (text: string, attachments: readonly Attached[]) => {
    addQueued(text);
    try {
      await send.mutateAsync({ chatId, text, attached: requestOf(attachments) });
      void queryClient.invalidateQueries({ queryKey: ["content"] });
    } catch (error) {
      dropQueued(text);
      throw error;
    }
  };

  const submit = async (text: string): Promise<boolean> => {
    const message = text.trim();
    if (!message) return false;
    try {
      await say(message, attached);
      setPicked(null);
      return true;
    } catch {
      return false;
    }
  };

  /** Say something to the agent that is about no material: nothing is attached. */
  const ask = async (text: string): Promise<boolean> => {
    try {
      await say(text, []);
      return true;
    } catch {
      return false;
    }
  };

  const takeComment = useEffectEvent((comment: ViewComment) => {
    const message = commentAsMessage(comment, materials, open);
    if (message === null) return;
    comment.taken = true;
    void say(message.text, message.attached).catch(() => undefined);
  });
  useEffect(() => {
    const onComment = (event: Event) => takeComment((event as CustomEvent<ViewComment>).detail);
    window.addEventListener(COMMENT_EVENT, onComment);
    return () => window.removeEventListener(COMMENT_EVENT, onComment);
  }, []);

  return {
    transcript,
    queued,
    busy: transcript.working || queued.length > 0,
    attached,
    toggleAttached: (item: Attached) => setPicked(toggled(attached, item)),
    /** Attach a version, keeping it if it already is. */
    attach: (item: Attached) => setPicked(isAttached(attached, item) ? attached : toggled(attached, item)),
    clearAttached: () => setPicked([]),
    submit,
    ask,
    isRefused: send.isError,
    halt: () => {
      clearQueued();
      stop.mutate(chatId);
    },
    isStopping: stop.isPending,
  };
}
