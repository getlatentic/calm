import { Button } from "@/shared/components/ui/button";

import type { Chat } from "./chatApi";

export const chatName = (chat: Chat): string =>
  chat.title ?? (chat.slot === 0 ? "This content" : `Chat ${chat.slot + 1}`);

const TAB_COLOUR = {
  selected: "border-primary bg-accent font-semibold text-primary",
  other: "border-input bg-card text-muted-foreground hover:border-primary",
} as const;

const startedByTitle = (chat: Chat): string | undefined =>
  chat.created_by ? `Started by ${chat.created_by}` : undefined;

function ChatTab({ chat, selected, onSelect }: { chat: Chat; onSelect: (chatId: string) => void; selected: null | string; }) {
  const isSelected = chat.chat_id === selected;
  const colour = TAB_COLOUR[isSelected ? "selected" : "other"];
  const className = `h-auto rounded-none px-2.5 py-1 text-xs font-normal ${colour}`;
  const startedBy = startedByTitle(chat);
  const isWorking = chat.working;
  return (
    <Button className={className} size="sm" title={startedBy} variant="outline" onClick={() => onSelect(chat.chat_id)}>
      {chatName(chat)}
      {isWorking && <span className="ml-1.5 animate-pulse text-primary">●</span>}
    </Button>
  );
}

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
  onSelect: (chatId: string) => void;
  onStart: () => void;
  selected: null | string;
  starting: boolean;
}) {
  const hasChoice = chats.length > 1;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {hasChoice &&
        chats.map((chat) => (
          <ChatTab key={chat.chat_id} chat={chat} selected={selected} onSelect={onSelect} />
        ))}
      <Button
        className="ml-auto font-normal text-muted-foreground"
        disabled={starting}
        size="xs"
        variant="ghost"
        onClick={onStart}
      >
        New chat
      </Button>
    </div>
  );
}
