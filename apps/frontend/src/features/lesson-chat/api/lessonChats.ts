import { apiFetch } from "@/shared/api/client";
import { followEvents, type ChatSource } from "@/features/content-chat/chatApi";

/** One chat about a lesson. It is not tied to one material: its agent makes and changes any. */
export type LessonChat = {
  chat_id: string;
  title: string | null;
  created_by: string | null;
  created_at: string;
  /** The last thing said or done in it; its start while nothing has been. */
  last_at: string;
  /** The materials it made or changed, by content id. */
  materials: string[];
  working: boolean;
};

/** A material attached to a message, at the version the teacher means. */
export type Attachment = { content_id: string; version: number };

const chats = (lessonId: string) => `/lessons/${encodeURIComponent(lessonId)}/chats`;
const chat = (lessonId: string, chatId: string) => `${chats(lessonId)}/${encodeURIComponent(chatId)}`;

export const lessonChatsKey = (lessonId: string) => ["lessonChats", lessonId] as const;

export const listLessonChats = (lessonId: string): Promise<LessonChat[]> =>
  apiFetch<LessonChat[]>(chats(lessonId));

export const startLessonChat = (lessonId: string, title?: string): Promise<LessonChat> =>
  apiFetch<LessonChat>(chats(lessonId), { method: "POST", body: JSON.stringify({ title }) });

/** Taken at once and answered in the background: the answer arrives on the chat's stream. */
export const sendLessonMessage = (
  lessonId: string,
  chatId: string,
  text: string,
  attached: readonly Attachment[],
): Promise<{ waiting: number }> =>
  apiFetch<{ waiting: number }>(`${chat(lessonId, chatId)}/messages`, {
    method: "POST",
    body: JSON.stringify({ text, attached }),
  });

/** Stops what the chat's agent is doing and drops the messages waiting. What it saved stays. */
export const stopLessonChat = (
  lessonId: string,
  chatId: string,
): Promise<{ stopped: boolean; dropped: number }> =>
  apiFetch<{ stopped: boolean; dropped: number }>(`${chat(lessonId, chatId)}/stop`, {
    method: "POST",
  });

/** The chats about a lesson, followed and listed as the chats on content are. */
export const lessonChatSource: ChatSource = {
  follow: (lessonId, chatId, after, signal, onEvent) =>
    followEvents(`${chat(lessonId, chatId)}/events`, after, signal, onEvent),
  chatsKey: lessonChatsKey,
};
