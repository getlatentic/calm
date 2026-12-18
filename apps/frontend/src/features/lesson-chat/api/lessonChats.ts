import { type ChatSource, followEvents } from "@/features/content-chat/chatApi";
import { apiFetch } from "@/shared/api/client";

import { lessonBoardKey } from "./board";

/** One chat about a lesson. It is not tied to one material: its agent makes and changes any. */
export type LessonChat = {
  chat_id: string;
  created_at: string;
  created_by: null | string;
  /** The last thing said or done in it; its start while nothing has been. */
  last_at: string;
  /** The materials it made or changed, by content id. */
  materials: string[];
  title: null | string;
  working: boolean;
};

/** A chat among the teacher's recent ones, with the lesson it is about. */
export type RecentChat = {
  chat_id: string;
  last_at: string;
  lesson_id: string;
  /** None until the lesson has been named. */
  lesson_title: null | string;
  period_number: number;
  title: string;
  week_number: number;
  working: boolean;
};

export const recentChatsKey = ["recentLessonChats"] as const;

/** The teacher's most recently active chats across their lessons, newest first. */
export const listRecentChats = (limit: number): Promise<RecentChat[]> =>
  apiFetch<RecentChat[]>(`/lessons/chats/recent?limit=${limit}`);

/** A material attached to a message, at the version the teacher means. */
export type Attachment = { content_id: string; version: number };

const chats = (lessonId: string) => `/lessons/${encodeURIComponent(lessonId)}/chats`;
const chat = (lessonId: string, chatId: string) => `${chats(lessonId)}/${encodeURIComponent(chatId)}`;

export const lessonChatsKey = (lessonId: string) => ["lessonChats", lessonId] as const;

export const listLessonChats = (lessonId: string): Promise<LessonChat[]> => apiFetch<LessonChat[]>(chats(lessonId));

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
export const stopLessonChat = (lessonId: string, chatId: string): Promise<{ dropped: number; stopped: boolean }> =>
  apiFetch<{ dropped: number; stopped: boolean }>(`${chat(lessonId, chatId)}/stop`, {
    method: "POST",
  });

/** The chats about a lesson, followed and listed as the chats on content are. */
export const lessonChatSource: ChatSource = {
  follow: (lessonId, chatId, ...position) => followEvents(`${chat(lessonId, chatId)}/events`, ...position),
  chatsKey: lessonChatsKey,
  workKey: lessonBoardKey,
};
