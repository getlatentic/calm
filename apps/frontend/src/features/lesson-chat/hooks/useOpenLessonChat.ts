import { useEffect, useRef } from "react";

import { ASK, DRAFT_CHAT, lessonChatAsking, lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { useRouter, useSearchParams } from "@/shared/router";

import { listedChats } from "../lib/chatList";
import { useLessonChats } from "./useLessonChats";

/**
 * Without a chat named, the lesson's latest chat with something in it opens, or a new one to
 * write in; a request that came with the address travels with it, so the plan and its materials
 * are made in one chat.
 */
export function useOpenLessonChat(lessonId: string, chatId: null | string) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const handled = useRef(false);
  const known = chats.data;
  const request = useSearchParams().get(ASK);

  useEffect(() => {
    if (chatId !== null || known === undefined || handled.current) {
      return;
    }
    handled.current = true;
    const to = (id: string) =>
      request === null ? lessonChatsPath(lessonId, id) : lessonChatAsking(lessonId, request, id);
    router.replace(to(listedChats(known, null).at(-1)?.chat_id ?? DRAFT_CHAT));
  }, [chatId, known, lessonId, request, router]);

  return { isError: chats.isError };
}
