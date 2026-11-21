import { Button } from "@/shared/components/ui/button";

import type { LessonChat } from "../api/lessonChats";

export const lessonChatName = (chat: LessonChat, index: number): string =>
  chat.title ?? `Chat ${index + 1}`;

/** The chats about the lesson, and a way to start another. */
export function LessonChatTabs({
  chats,
  selected,
  onSelect,
  onStart,
  starting,
}: {
  chats: readonly LessonChat[];
  selected: string | null;
  onSelect: (chatId: string) => void;
  onStart: () => void;
  starting: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {chats.length > 1
        ? chats.map((chat, index) => (
            <Button
              key={chat.chat_id}
              variant="outline"
              size="sm"
              aria-current={chat.chat_id === selected ? "page" : undefined}
              onClick={() => onSelect(chat.chat_id)}
              title={chat.created_by ? `Started by ${chat.created_by}` : undefined}
              className={`h-auto rounded-none px-2.5 py-1 text-xs font-normal ${
                chat.chat_id === selected
                  ? "border-primary bg-accent font-semibold text-primary"
                  : "border-input bg-card text-muted-foreground hover:border-primary"
              }`}
            >
              {lessonChatName(chat, index)}
              {chat.working ? <span className="ml-1.5 animate-pulse text-primary">●</span> : null}
            </Button>
          ))
        : null}
      <Button variant="ghost" size="xs" onClick={onStart} disabled={starting} className="ml-auto font-normal text-muted-foreground">
        New chat
      </Button>
    </div>
  );
}
