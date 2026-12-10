import type { ReactNode } from "react";

/** Shows the chat is at work. */
export function WorkingDot() {
  return <span className="animate-pulse text-primary">●</span>;
}

/** A chat's name, cut short with an ellipsis where it does not fit. */
export function ChatTitle({ children }: { children: ReactNode }) {
  return <span className="truncate">{children}</span>;
}

/** The first line of a chat in the menu: its name, whether it works, whether it is open. */
export function ChatMenuTitle({ children }: { children: ReactNode }) {
  return <span className="flex items-center gap-2 text-sm font-medium">{children}</span>;
}

/** How many chats the lesson has, beside the open one's name. */
export function ChatCount({ children }: { children: string }) {
  return <span className="font-normal text-muted-foreground">{children}</span>;
}

export function ChatMenuHint({ children }: { children: ReactNode }) {
  return <span className="truncate text-xs text-muted-foreground">{children}</span>;
}
