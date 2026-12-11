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
export const chatCountText = (count: number): null | string => (count > 1 ? `· ${count}` : null);
