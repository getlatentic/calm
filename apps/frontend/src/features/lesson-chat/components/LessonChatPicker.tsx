import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";

import type { LessonChat } from "../api/lessonChats";
import { useNow } from "../hooks/useNow";
import { byRecent, chatSubtitle, lessonChatName } from "../lib/chatList";

/**
 * The lesson's chats, the latest first, each with the materials it made and when. The chat open
 * is the button; the rest are a choice away, with a way to start another.
 */
export function LessonChatPicker({
  chats,
  selected,
  labelOf,
  onSelect,
  onStart,
  starting,
}: {
  chats: readonly LessonChat[];
  selected: string | null;
  labelOf: (contentId: string) => string | undefined;
  onSelect: (chatId: string) => void;
  onStart: () => void;
  starting: boolean;
}) {
  const now = useNow();
  const current = chats.find((chat) => chat.chat_id === selected);
  return (
    <div className="flex items-center gap-1.5">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              className="h-auto max-w-full gap-1.5 px-2 py-1 text-sm font-semibold"
              data-testid="chat-picker"
            />
          }
        >
          <span className="truncate">{current ? lessonChatName(current) : "Chats"}</span>
          {current?.working ? <span className="animate-pulse text-primary">●</span> : null}
          <ChevronDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-80">
          {byRecent(chats).map((chat) => (
            <DropdownMenuItem
              key={chat.chat_id}
              onClick={() => onSelect(chat.chat_id)}
              className="flex-col items-stretch gap-0.5 px-3 py-2"
              data-testid={`chat-${chat.chat_id}`}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <span className="truncate">{lessonChatName(chat)}</span>
                {chat.working ? <span className="animate-pulse text-primary">●</span> : null}
                {chat.chat_id === selected ? <CheckIcon aria-hidden="true" className="ml-auto size-4" /> : null}
              </span>
              <span className="truncate text-xs text-muted-foreground">{chatSubtitle(chat, labelOf, now)}</span>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onStart} disabled={starting} className="px-3 py-2 text-sm">
            <PlusIcon aria-hidden="true" /> New chat
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Button variant="ghost" size="xs" onClick={onStart} disabled={starting} className="ml-auto font-normal text-muted-foreground">
        New chat
      </Button>
    </div>
  );
}
