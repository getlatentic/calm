import { Button } from "@/shared/components/ui/button";

import type { Chat } from "./chatApi";

export const chatName = (chat: Chat): string =>
  chat.title ?? (chat.slot === 0 ? "This content" : `Chat ${chat.slot + 1}`);

/** The chats on a piece of content, any of which can be opened, and a way to start another. */
export function ChatPicker({
  chats,
  selected,
  onSelect,
  onStart,
  starting,
}: {
  chats: readonly Chat[];
  selected: string | null;
  onSelect: (chatId: string) => void;
  onStart: () => void;
  starting: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-(--line) pb-3 text-xs">
      {chats.map((chat) => (
        <Button
          key={chat.chat_id}
          variant="outline"
          size="sm"
          onClick={() => onSelect(chat.chat_id)}
          title={chat.created_by ? `Started by ${chat.created_by}` : undefined}
          className={`h-auto rounded-none px-2.5 py-1 text-xs font-normal ${
            chat.chat_id === selected
              ? "border-(--accent) bg-(--accent-soft) font-semibold text-(--accent)"
              : "border-(--line-2) bg-(--surface) text-(--ink-2) hover:border-(--accent)"
          }`}
        >
          {chatName(chat)}
          {chat.working ? (
            <span className="ml-1.5 animate-pulse text-(--accent)">●</span>
          ) : null}
        </Button>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={onStart}
        disabled={starting}
        className="h-auto rounded-none border-dashed border-(--line-2) bg-transparent px-2.5 py-1 text-xs font-normal text-(--ink-2) hover:border-(--accent) hover:bg-transparent"
      >
        + New chat
      </Button>
    </div>
  );
}
