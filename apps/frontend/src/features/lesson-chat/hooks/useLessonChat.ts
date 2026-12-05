import { useChatTranscript } from "@/features/content-chat/useChatTranscript";

import type { Attached, Material } from "../lib/attachments";

import { lessonChatSource } from "../api/lessonChats";
import { useStopLessonChat } from "./useLessonChats";
import { usePickedAttachments } from "./usePickedAttachments";
import { useSayInChat } from "./useSayInChat";
import { useTakeViewComments } from "./useTakeViewComments";

/**
 * One chat about a lesson: what is said in it, what is attached to the next message, and a way
 * to say something. A version chosen in a page the chat shows is a message like one typed.
 */
export function useLessonChat(lessonId: string, chatId: string, materials: readonly Material[], open: Attached | null) {
  const { transcript, queued, addQueued, dropQueued, clearQueued } = useChatTranscript(
    lessonId,
    chatId,
    lessonChatSource,
  );
  const { say, isRefused } = useSayInChat(lessonId, chatId, { addQueued, dropQueued });
  const stop = useStopLessonChat(lessonId);
  const { followOpen, ...picks } = usePickedAttachments(chatId, open);
  useTakeViewComments(say, materials, open);

  const submit = async (text: string): Promise<boolean> => {
    const message = text.trim();
    if (!message) {
      return false;
    }
    try {
      await say(message, picks.attached);
      followOpen();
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

  return {
    transcript,
    queued,
    busy: transcript.working || queued.length > 0,
    ...picks,
    submit,
    ask,
    isRefused,
    halt: () => {
      clearQueued();
      stop.mutate(chatId);
    },
    isStopping: stop.isPending,
  };
}
