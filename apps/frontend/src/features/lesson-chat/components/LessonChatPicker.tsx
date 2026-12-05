import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Row } from "@/shared/components/ui/Layout";

import type { LessonChat } from "../api/lessonChats";

import { useNow } from "../hooks/useNow";
import { byRecent, chatSubtitle, lessonChatName } from "../lib/chatList";
import { ChatMenuHint, ChatMenuTitle, ChatTitle, WorkingDot } from "./PickerParts";

/** The chats to choose from, which one is open, and what picking one does. */
export type ChatChoices = {
  chats: readonly LessonChat[];
  labelOf: (contentId: string) => string | undefined;
  onSelect: (chatId: string) => void;
  selected: null | string;
};

type MenuRow = { chat: LessonChat; hint: string; isSelected: boolean; title: string; };

const NEW_CHAT_BUTTON = {
  variant: "ghost",
  size: "icon-sm",
  "aria-label": "New chat",
  title: "New chat",
  className: "ml-auto text-muted-foreground",
  "data-testid": "new-chat",
} as const;

function CurrentChat({ title, isWorking }: { isWorking: boolean; title: string; }) {
  return (
    <DropdownMenuTrigger
      render={
        <Button
          className="h-auto max-w-full gap-1.5 px-2 py-1 text-sm font-semibold"
          data-testid="chat-picker"
          size="sm"
          variant="ghost"
        />
      }
    >
      <ChatTitle>{title}</ChatTitle>
      {isWorking && <WorkingDot />}
      <ChevronDownIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
    </DropdownMenuTrigger>
  );
}

function ChatMenuItem({ row, onSelect }: { onSelect: (chatId: string) => void; row: MenuRow; }) {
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
  const rows = byRecent(chats).map((chat) => ({
    chat,
    title: lessonChatName(chat),
    hint: chatSubtitle(chat, labelOf, now),
    isSelected: chat.chat_id === selected,
  }));
  return (
    <DropdownMenu>
      <CurrentChat isWorking={currentIsWorking} title={currentTitle} />
      <DropdownMenuContent align="start" className="w-80">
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
  onStart,
  starting,
}: {
  choices: ChatChoices;
  onStart: () => void;
  starting: boolean;
}) {
  return (
    <Row gap={1.5}>
      <ChatMenu {...choices} />
      <Button {...NEW_CHAT_BUTTON} disabled={starting} onClick={onStart}>
        <PlusIcon aria-hidden="true" />
      </Button>
    </Row>
  );
}
