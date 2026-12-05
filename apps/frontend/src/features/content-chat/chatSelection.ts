/** The chat shown: the one chosen while it is still there, else the first. */
export function chosenChatId(chosen: string | null, chats: readonly { chat_id: string }[]): string | null {
  if (chosen && chats.some((chat) => chat.chat_id === chosen)) return chosen;
  return chats[0]?.chat_id ?? null;
}
