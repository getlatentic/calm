import { useState } from "react";

import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { useRouter } from "@/shared/router";

import type { Attached } from "../lib/attachments";

import { isEmptyChat } from "../lib/chatEmpty";
import { makeRequest, type ToMake } from "../lib/notMade";
import { chatNameLookup, materialLabel, openedAt, paneStatusOf, waitingToRead } from "../lib/openChatView";
import { useLessonChat } from "./useLessonChat";
import { useLessonChats, useStartLessonChat } from "./useLessonChats";
import { useLessonMaterials } from "./useLessonMaterials";
import { useOpenWhatChatShowed } from "./useOpenWhatChatShowed";
import { useSendAskedOnce } from "./useSendAskedOnce";

/** One open chat about a lesson: the chat, the lesson's materials, which one is open beside it, and the ways to move between them. */
export function useOpenChatScreen(lessonId: string, chatId: string) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const { materials, toMake, planState, isLoading } = useLessonMaterials(lessonId);
  const [open, setOpen] = useState<Attached | null>(null);
  const chat = useLessonChat(lessonId, chatId, materials, open);
  useOpenWhatChatShowed(chat.transcript.lines, setOpen);
  useSendAskedOnce(lessonId, chatId, chat.ask);

  return {
    chatId,
    chat,
    materials,
    toMake,
    planState,
    isLoading,
    open,
    chatList: chats.data ?? [],
    starting: start.isPending,
    isEmpty: isEmptyChat(chat),
    paneStatus: paneStatusOf(waitingToRead(materials)),
    labelOf: (contentId: string) => materialLabel(materials, contentId),
    chatNameOf: chatNameLookup(chats.data ?? []),
    openMaterial: (contentId: string, version: null | number) => setOpen(openedAt(materials, contentId, version)),
    closeMaterial: () => setOpen(null),
    selectChat: (next: string) => router.push(lessonChatsPath(lessonId, next)),
    startChat: () =>
      start.mutate(undefined, { onSuccess: (made) => router.push(lessonChatsPath(lessonId, made.chat_id)) }),
    make: (item: ToMake) => {
      void chat.ask(makeRequest(item.label));
    },
    changeAttached: (contentId: string, version: number) => chat.attach({ contentId, version }),
  };
}
