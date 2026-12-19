import { CheckIcon, ChevronDownIcon, MessagesSquareIcon, SquarePenIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Row } from "@/shared/components/ui/Layout";
import { useNow } from "@/shared/hooks/useNow";

import type { LessonChat } from "../api/lessonChats";

import { byRecent, chatCountText, chatSubtitle, lessonChatName, listedChats, pickerParts } from "../lib/chatList";
import { ChatCount, ChatMenuHint, ChatMenuTitle, ChatTitle, WorkingDot } from "./PickerParts";

/** The chats to choose from, which one is open, and what picking one does. */
export type ChatChoices = {
  chats: readonly LessonChat[];
  labelOf: (contentId: string) => string | undefined;
  onSelect: (chatId: string) => void;
  selected: null | string;
};

type MenuRow = { chat: LessonChat; hint: string; isSelected: boolean; title: string };

const NEW_CHAT_BUTTON = {
  variant: "outline",
  size: "icon-sm",
  "aria-label": "New chat",
  title: "New chat",
  className: "bg-card",
  "data-testid": "new-chat",
} as const;

/** The open chat's name, and how many chats the lesson has when there is more than one. */
function CurrentChat({ title, isWorking, count }: { count: null | string; isWorking: boolean; title: string }) {
  return (
    <DropdownMenuTrigger
      render={
        <Button
          aria-label={`Chats: ${title}`}
          className="h-8 max-w-full min-w-0 shrink gap-1 bg-card px-2.5 text-[13px] font-medium"
          data-testid="chat-picker"
          size="sm"
          variant="outline"
        />
      }
    >
      {/* On a phone the lesson's name needs the room; the menu is an icon. */}
      <MessagesSquareIcon aria-hidden="true" className="sm:hidden" />
      <span className="hidden min-w-0 items-center gap-1 sm:flex">
        <ChatTitle>{title}</ChatTitle>
        {count && <ChatCount>{count}</ChatCount>}
      </span>
      {isWorking && <WorkingDot />}
      <ChevronDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
    </DropdownMenuTrigger>
  );
}

function ChatMenuItem({ row, onSelect }: { onSelect: (chatId: string) => void; row: MenuRow }) {
  const { chat, title, hint, isSelected } = row;
  return (
    <DropdownMenuItem
      className="flex-col items-stretch gap-0.5 px-3 py-2"
      data-testid={`chat-${chat.chat_id}`}
      onClick={() => onSelect(chat.chat_id)}
    >
      <ChatMenuTitle>
        <ChatTitle>{title}</ChatTitle>
        {chat.working && <WorkingDot />}
        {isSelected && <CheckIcon aria-hidden="true" className="ml-auto size-4" />}
      </ChatMenuTitle>
      <ChatMenuHint>{hint}</ChatMenuHint>
    </DropdownMenuItem>
  );
}

function ChatMenu({ chats, selected, labelOf, onSelect }: ChatChoices) {
  const now = useNow();
  const current = chats.find((chat) => chat.chat_id === selected);
  const currentTitle = current ? lessonChatName(current) : "New chat";
  const currentIsWorking = Boolean(current?.working);
  const count = chatCountText(chats.length);
  const rows = byRecent(chats).map((chat) => ({
    chat,
    title: lessonChatName(chat),
    hint: chatSubtitle(chat, labelOf, now),
    isSelected: chat.chat_id === selected,
  }));
  return (
    <DropdownMenu>
      <CurrentChat count={count} isWorking={currentIsWorking} title={currentTitle} />
      <DropdownMenuContent align="end" className="w-80">
        {rows.map((row) => (
          <ChatMenuItem key={row.chat.chat_id} row={row} onSelect={onSelect} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * The lesson's chats, the latest first, each with the materials it made and when. The chat open
 * is the button; the rest are a choice away, with a way to start another.
 */
export function LessonChatPicker({
  choices,
  isEmpty,
  onStart,
  starting,
}: {
  choices: ChatChoices;
  isEmpty: boolean;
  onStart: () => void;
  starting: boolean;
}) {
  const chats = listedChats(choices.chats, choices.selected);
  const parts = pickerParts(chats.length, isEmpty);
  return (
    <Row className="min-w-0" gap={1.5}>
      {parts.list && <ChatMenu {...choices} chats={chats} />}
      {parts.newChat && (
        <Button {...NEW_CHAT_BUTTON} disabled={starting} onClick={onStart}>
          <SquarePenIcon aria-hidden="true" />
        </Button>
      )}
    </Row>
  );
}
