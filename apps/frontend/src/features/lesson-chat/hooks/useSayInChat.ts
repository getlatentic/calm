import { useQueryClient } from "@tanstack/react-query";

import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { messageRefusal } from "@/shared/components/chat/messageRefusal";
import { useRouter } from "@/shared/router";

import { type Attached, requestOf } from "../lib/attachments";
import { useSendLessonMessage, useStartLessonChat } from "./useLessonChats";

type Queue = { addQueued: (text: string) => void; dropQueued: (text: string) => void };

/**
 * Sends a message to a lesson's chat, showing it as waiting until the server has it; a refused one
 * is dropped and thrown. With no `chatId` the chat is stored first, and opened once it has the message.
 */
export function useSayInChat(lessonId: string, chatId: null | string, { addQueued, dropQueued }: Queue) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const start = useStartLessonChat(lessonId);
  const send = useSendLessonMessage(lessonId);
  const chatToSayIn = async (): Promise<string> => {
    if (chatId !== null) {
      return chatId;
    }
    const made = await start.mutateAsync(undefined);
    return made.chat_id;
  };
  const say = async (text: string, attachments: readonly Attached[]) => {
    addQueued(text);
    try {
      const id = await chatToSayIn();
      await send.mutateAsync({ chatId: id, text, attached: requestOf(attachments) });
      void queryClient.invalidateQueries({ queryKey: ["content"] });
      if (chatId === null) {
        router.replace(lessonChatsPath(lessonId, id));
      }
    } catch (error) {
      dropQueued(text);
      throw error;
    }
  };
  return { say, refusal: messageRefusal(send.error ?? start.error) };
}
