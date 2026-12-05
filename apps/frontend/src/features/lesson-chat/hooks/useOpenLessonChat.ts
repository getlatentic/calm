import { useEffect, useRef } from "react";

import { ASK, lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { useRouter, useSearchParams } from "@/shared/router";

import { useLessonChats, useStartLessonChat } from "./useLessonChats";

/**
 * Without a chat named, the lesson's latest chat opens, or a first one is started. A request that
 * came with the address starts a chat of its own and travels with it.
 */
export function useOpenLessonChat(lessonId: string, chatId: null | string) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const handled = useRef(false);
  const known = chats.data;
  const request = useSearchParams().get(ASK);

  useEffect(() => {
    if (chatId !== null || known === undefined || handled.current) {
      return;
    }
    handled.current = true;
    const to = (id: string) =>
      lessonChatsPath(lessonId, id) + (request === null ? "" : `?${ASK}=${encodeURIComponent(request)}`);
    const latest = known.at(-1);
    if (latest && request === null) {
      router.replace(to(latest.chat_id));
    } else {
      start.mutate(undefined, { onSuccess: (made) => router.replace(to(made.chat_id)) });
    }
  }, [chatId, known, lessonId, request, router, start]);

  return { isError: chats.isError };
}
