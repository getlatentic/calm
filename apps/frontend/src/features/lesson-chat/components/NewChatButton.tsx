import { MessageSquarePlusIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

const BUTTON = {
  variant: "ghost",
  size: "icon-sm",
  "aria-label": "New chat",
  title: "New chat",
  "data-testid": "new-chat",
  className: "text-muted-foreground hover:text-foreground",
} as const;

/** Starts a new chat about the lesson; the chats already had are in the sidebar. */
export function NewChatButton({ onStart }: { onStart: () => void }) {
  return (
    <Button {...BUTTON} onClick={onStart}>
      <MessageSquarePlusIcon aria-hidden="true" />
    </Button>
  );
}
