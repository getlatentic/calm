import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  lessonChatsKey,
  listLessonChats,
  sendLessonMessage,
  startLessonChat,
  stopLessonChat,
  type Attachment,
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
    mutationFn: ({
      chatId,
      text,
      attached,
    }: {
      chatId: string;
      text: string;
      attached: readonly Attachment[];
    }) => sendLessonMessage(lessonId, chatId, text, attached),
    // The first message names the chat.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: lessonChatsKey(lessonId) });
    },
  });
}

export function useStopLessonChat(lessonId: string) {
  return useMutation({ mutationFn: (chatId: string) => stopLessonChat(lessonId, chatId) });
}
