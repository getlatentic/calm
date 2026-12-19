import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  type Attachment,
  lessonChatsKey,
  listLessonChats,
  recentChatsKey,
  sendLessonMessage,
  startLessonChat,
  stopLessonChat,
} from "../api/lessonChats";

/** The chats about a lesson, read again now and then so one that is working shows. */
export function useLessonChats(lessonId: string) {
  return useQuery({
    queryKey: lessonChatsKey(lessonId),
    queryFn: () => listLessonChats(lessonId),
    refetchInterval: 10_000,
  });
}

export function useStartLessonChat(lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title?: string) => startLessonChat(lessonId, title),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: lessonChatsKey(lessonId) });
    },
  });
}

export function useSendLessonMessage(lessonId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chatId, text, attached }: { attached: readonly Attachment[]; chatId: string; text: string }) =>
      sendLessonMessage(lessonId, chatId, text, attached),
    // The first message names the chat, so it joins the recent ones.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: lessonChatsKey(lessonId) });
      void queryClient.invalidateQueries({ queryKey: recentChatsKey });
    },
  });
}

export function useStopLessonChat(lessonId: string) {
  return useMutation({ mutationFn: (chatId: string) => stopLessonChat(lessonId, chatId) });
}
