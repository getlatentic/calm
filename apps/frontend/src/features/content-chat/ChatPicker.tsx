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

function ChatTab({ chat, selected, onSelect }: { chat: Chat; selected: string | null; onSelect: (chatId: string) => void }) {
  const isSelected = chat.chat_id === selected;
  const colour = TAB_COLOUR[isSelected ? "selected" : "other"];
  const className = `h-auto rounded-none px-2.5 py-1 text-xs font-normal ${colour}`;
  const startedBy = startedByTitle(chat);
  const isWorking = chat.working;
  return (
    <Button variant="outline" size="sm" onClick={() => onSelect(chat.chat_id)} title={startedBy} className={className}>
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
  selected: string | null;
  onSelect: (chatId: string) => void;
  onStart: () => void;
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
