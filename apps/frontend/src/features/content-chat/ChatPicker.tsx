import { Button } from "@/shared/components/ui/button";

import type { Chat } from "./chatApi";

export const chatName = (chat: Chat): string =>
  chat.title ?? (chat.slot === 0 ? "This content" : `Chat ${chat.slot + 1}`);

/**
 * The chats on a piece of content and a way to start another. With one chat there is nothing to
 * pick, so only the quiet way to start another shows.
 */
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
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {chats.length > 1 ? chats.map((chat) => (
        <Button
          key={chat.chat_id}
          variant="outline"
          size="sm"
          onClick={() => onSelect(chat.chat_id)}
          title={chat.created_by ? `Started by ${chat.created_by}` : undefined}
          className={`h-auto rounded-none px-2.5 py-1 text-xs font-normal ${
            chat.chat_id === selected
              ? "border-primary bg-accent font-semibold text-primary"
              : "border-input bg-card text-muted-foreground hover:border-primary"
          }`}
        >
          {chatName(chat)}
          {chat.working ? (
            <span className="ml-1.5 animate-pulse text-primary">●</span>
          ) : null}
        </Button>
      )) : null}
      <Button
        variant="ghost"
        size="xs"
        onClick={onStart}
        disabled={starting}
        className="ml-auto font-normal text-muted-foreground"
      >
        New chat
      </Button>
    </div>
  );
}
