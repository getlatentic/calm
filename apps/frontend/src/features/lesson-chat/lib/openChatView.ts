import type { LessonChat } from "../api/lessonChats";
import type { Attached, Material } from "./attachments";

import { lessonChatName } from "./chatList";

/** How many materials have a version newer than the one learners see. */
export const waitingToRead = (materials: readonly Material[]): number =>
  materials.filter((m) => m.newestVersion > (m.approvedVersion ?? 0)).length;

/** What the materials pane says beside its title: how many wait to be read; nothing when none do. */
export const paneStatusOf = (waiting: number): null | string => (waiting > 0 ? `${waiting} to read` : null);

/**
 * Whether the lesson sits beside the chat. A lesson that has something to show is, and so is one
 * still being read when the chat is a stored one: that chat is about a lesson with a plan, so the
 * room is kept and the page does not rearrange itself when the board arrives.
 */
export const paneShown = (lesson: {
  closed: boolean;
  hasContent: boolean;
  reading: boolean;
  stored: boolean;
}): boolean => (lesson.hasContent || (lesson.stored && lesson.reading)) && !lesson.closed;

export const materialLabel = (materials: readonly Material[], contentId: string): string | undefined =>
  materials.find((m) => m.contentId === contentId)?.label;

/** A material opened at a version; with none given, its newest. */
export function openedAt(materials: readonly Material[], contentId: string, version: null | number): Attached {
  const newest = materials.find((m) => m.contentId === contentId)?.newestVersion;
  return { contentId, version: version ?? newest ?? 1 };
}

/** The name of a chat by its id, as the chat list shows it; none for a chat the list does not hold. */
export function chatNameLookup(chats: readonly LessonChat[]): (chatId: string) => null | string {
  const names = new Map(chats.map((c) => [c.chat_id, lessonChatName(c)]));
  return (chatId) => names.get(chatId) ?? null;
}
