import type { LessonChat } from "../api/lessonChats";

/** What a chat is called: the name its first message gave it; before one, it is new. */
export const lessonChatName = (chat: LessonChat): string => chat.title ?? "New chat";

/** The chats with the latest activity first. */
export const byRecent = (chats: readonly LessonChat[]): LessonChat[] =>
  [...chats].sort((a, b) => Date.parse(b.last_at) - Date.parse(a.last_at));

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** When, as a person says it: now, minutes or hours ago, else the day. */
export function ago(at: string, now: number): string {
  const elapsed = now - Date.parse(at);
  if (elapsed < MINUTE) {
    return "now";
  }
  if (elapsed < HOUR) {
    return `${Math.floor(elapsed / MINUTE)} min ago`;
  }
  if (elapsed < 24 * HOUR) {
    return `${Math.floor(elapsed / HOUR)} h ago`;
  }
  return new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** What a chat did and when, such as `Slides, Class test · 2 h ago`. */
export function chatSubtitle(
  chat: LessonChat,
  labelOf: (contentId: string) => string | undefined,
  now: number,
): string {
  const made = chat.materials.map(labelOf).filter((label): label is string => Boolean(label));
  return [made.join(", "), ago(chat.last_at, now)].filter(Boolean).join(" · ");
}

/** "· 3" beside the open chat's name when the lesson has more than one chat; null for one. */
/** The chats worth listing: ones with something in them, and the open one. A chat nobody wrote in is only clutter. */
export const listedChats = (chats: readonly LessonChat[], selected: null | string): LessonChat[] =>
  chats.filter((chat) => chat.title !== null || chat.working || chat.materials.length > 0 || chat.chat_id === selected);

/**
 * What the header's chat controls are for. The list is for moving to another chat; the pencil is
 * for starting one. An empty chat is already a new one, so it has no pencil, and with no other
 * chat to move to it has no list either.
 */
export const pickerParts = (chatCount: number, isEmpty: boolean): { list: boolean; newChat: boolean } => ({
  list: !isEmpty || chatCount > 1,
  newChat: !isEmpty,
});

export const chatCountText = (count: number): null | string => (count > 1 ? `· ${count}` : null);
