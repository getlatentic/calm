import { useChatTranscript } from "@/features/content-chat/useChatTranscript";

import type { Attached, Material } from "../lib/attachments";

import { lessonChatSource } from "../api/lessonChats";
import { useStopLessonChat } from "./useLessonChats";
import { usePickedAttachments } from "./usePickedAttachments";
import { useSayInChat } from "./useSayInChat";
import { useTakeViewComments } from "./useTakeViewComments";

/** Stops the chat's turn, and drops the messages waiting behind it; a chat not yet stored has nothing to stop. */
function useHalt(lessonId: string, chatId: null | string, clearQueued: () => void) {
  const stop = useStopLessonChat(lessonId);
  const halt = () => {
    clearQueued();
    if (chatId !== null) {
      stop.mutate(chatId);
    }
  };
  return { halt, isStopping: stop.isPending };
}

/**
 * One chat about a lesson: what is said in it, what is attached to the next message, and a way
 * to say something; with no `chatId` yet, the first thing said stores the chat. A version chosen in a page the chat shows is a message like one typed.
 */
export function useLessonChat(
  lessonId: string,
  chatId: null | string,
  materials: readonly Material[],
  open: Attached | null,
) {
  const { transcript, queued, addQueued, dropQueued, clearQueued } = useChatTranscript(
    lessonId,
    chatId,
    lessonChatSource,
  );
  const { say, refusal } = useSayInChat(lessonId, chatId, { addQueued, dropQueued });
  const { halt, isStopping } = useHalt(lessonId, chatId, clearQueued);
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
    drafting: chatId === null,
    busy: transcript.working || queued.length > 0,
    ...picks,
    submit,
    ask,
    refusal,
    halt,
    isStopping,
  };
}
