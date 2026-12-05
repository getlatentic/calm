import { API_BASE_URL, apiFetch } from "@/shared/api/client";
import { authHeaders } from "@/shared/lib/auth";

import { SseParser, type ServerEvent } from "./sse";

/** One chat on a piece of content. */
export type Chat = {
  chat_id: string;
  /** 0 is the content's own chat: the one its agent began in. */
  slot: number;
  title: string | null;
  created_by: string | null;
  created_at: string;
  working: boolean;
};

/** Where in the content the teacher pointed, and the text they selected there. */
export type ChatHighlight = {
  selected_text: string;
  unit_id?: string;
  path?: string;
  step_id?: string;
  block_id?: string;
  lesson_objective_id?: string;
};

const chats = (contentId: string) =>
  `/content/${encodeURIComponent(contentId)}/chats`;

export const listChats = (contentId: string): Promise<Chat[]> =>
  apiFetch<Chat[]>(chats(contentId));

export const startChat = (contentId: string, title?: string): Promise<Chat> =>
  apiFetch<Chat>(chats(contentId), {
    method: "POST",
    body: JSON.stringify({ title }),
  });

/** What the teacher says to the agent: the words, the passage pointed at, and the version they are about. */
export type OutgoingMessage = {
  text: string;
  highlight?: ChatHighlight | null;
  baseVersion?: number | null;
};

/** Taken at once and answered in the background: the answer arrives on the chat's stream. */
export const sendMessage = (
  contentId: string,
  chatId: string,
  { text, highlight, baseVersion }: OutgoingMessage,
): Promise<{ waiting: number }> =>
  apiFetch<{ waiting: number }>(
    `${chats(contentId)}/${encodeURIComponent(chatId)}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ text, ...highlight, base_version: baseVersion ?? undefined }),
    },
  );

/** Stops what the chat's agent is doing and drops the messages waiting. Nothing is saved. */
export const stopChat = (
  contentId: string,
  chatId: string,
): Promise<{ stopped: boolean; dropped: number }> =>
  apiFetch<{ stopped: boolean; dropped: number }>(
    `${chats(contentId)}/${encodeURIComponent(chatId)}/stop`,
    { method: "POST" },
  );

/**
 * Follows the stream of events at `path` (a chat's `/events` address) from the event after
 * `after`, calling `onEvent` for each, until the server ends it, the connection drops, or
 * `signal` aborts.
 */
export async function followEvents(
  path: string,
  after: number,
  signal: AbortSignal,
  onEvent: (event: ServerEvent) => void,
): Promise<void> {
  const url = `${API_BASE_URL}${path}?after=${after}`;
  const response = await fetch(url, {
    headers: authHeaders(),
    signal,
  });
  if (!response.ok || !response.body)
    {throw new Error(`The chat could not be followed: ${response.status}`);}
  const parser = new SseParser();
  const intoEvents = new WritableStream<string>({
    write: (chunk) => {
      parser.push(chunk).forEach(onEvent);
    },
  });
  await response.body.pipeThrough(new TextDecoderStream()).pipeTo(intoEvents);
}

/** Where in a chat's stream to follow from, what stops it, and what receives each event. */
export type FollowPosition = [after: number, signal: AbortSignal, onEvent: (event: ServerEvent) => void];

const followChat: ChatSource["follow"] = (contentId, chatId, ...position) =>
  followEvents(`${chats(contentId)}/${encodeURIComponent(chatId)}/events`, ...position);

/** Where a chat's events are followed from, and which list of chats a finished turn refreshes. */
export type ChatSource = {
  follow: (scopeId: string, chatId: string, ...position: FollowPosition) => Promise<void>;
  chatsKey: (scopeId: string) => readonly unknown[];
};

/** The chats on a piece of content. */
export const contentChats: ChatSource = {
  follow: followChat,
  chatsKey: (contentId) => ["contentChats", contentId],
};
