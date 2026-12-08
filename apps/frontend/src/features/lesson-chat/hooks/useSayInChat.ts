import { useQueryClient } from "@tanstack/react-query";

import { messageRefusal } from "@/shared/components/chat/messageRefusal";

import { type Attached, requestOf } from "../lib/attachments";
import { useSendLessonMessage } from "./useLessonChats";

type Queue = { addQueued: (text: string) => void; dropQueued: (text: string) => void };

/** Sends a message to a lesson's chat, showing it as waiting until the server has it; a refused one is dropped and thrown. */
export function useSayInChat(lessonId: string, chatId: string, { addQueued, dropQueued }: Queue) {
  const queryClient = useQueryClient();
  const send = useSendLessonMessage(lessonId);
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
  return { say, refusal: messageRefusal(send.error) };
}
