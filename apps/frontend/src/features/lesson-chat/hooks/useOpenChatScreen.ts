import { useState } from "react";

import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { useRouter } from "@/shared/router";

import type { Attached } from "../lib/attachments";

import { chatState } from "../lib/chatState";
import { makeRequest, type ToMake } from "../lib/notMade";
import { chatNameLookup, materialLabel, openedAt, paneStatusOf, waitingToRead } from "../lib/openChatView";
import { useLessonChat } from "./useLessonChat";
import { useLessonChats, useStartLessonChat } from "./useLessonChats";
import { useLessonMaterials } from "./useLessonMaterials";
import { useLessonPane } from "./useLessonPane";
import { useOpenWhatChatShowed } from "./useOpenWhatChatShowed";
import { useSendAskedOnce } from "./useSendAskedOnce";

/** One open chat about a lesson: the chat, the lesson's materials, which one is open beside it, and the ways to move between them. */
export function useOpenChatScreen(lessonId: string, chatId: string) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const { materials, toMake, isLoading } = useLessonMaterials(lessonId);
  const pane = useLessonPane(lessonId, { isLoading, list: materials });
  const [open, setOpen] = useState<Attached | null>(null);
  // Only a material she opened herself goes with her next message; one the chat showed does not.
  const [openedByHer, setOpenedByHer] = useState(false);
  const chat = useLessonChat(lessonId, chatId, materials, openedByHer ? open : null);
  useOpenWhatChatShowed(chat.transcript, (shown) => {
    setOpen(shown);
    setOpenedByHer(false);
  });
  useSendAskedOnce(lessonId, chatId, chat.ask);
  const state = chatState(chat);

  return {
    lessonId,
    chatId,
    chat,
    materials,
    toMake,
    isLoading,
    open,
    chatList: chats.data ?? [],
    starting: start.isPending,
    isEmpty: state === "empty",
    started: state === "started",
    pane,
    /** Unknown until the materials are read, so their arrival is not news. */
    paneStatus: isLoading ? undefined : paneStatusOf(waitingToRead(materials)),
    labelOf: (contentId: string) => materialLabel(materials, contentId),
    chatNameOf: chatNameLookup(chats.data ?? []),
    openMaterial: (contentId: string, version: null | number) => {
      setOpen(openedAt(materials, contentId, version));
      setOpenedByHer(true);
      pane.reopen();
    },
    closeMaterial: () => setOpen(null),
    selectChat: (next: string) => router.push(lessonChatsPath(lessonId, next)),
    startChat: () =>
      start.mutate(undefined, { onSuccess: (made) => router.push(lessonChatsPath(lessonId, made.chat_id)) }),
    make: (item: ToMake) => {
      void chat.ask(makeRequest(item.label));
    },
    askAgent: (text: string) => {
      void chat.ask(text);
    },
    changeAttached: (contentId: string, version: number) => chat.attach({ contentId, version }),
  };
}
