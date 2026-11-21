import { ContentView } from "@/features/content/components/ContentView";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";

import type { useMaterialChat } from "../hooks/useMaterialChat";

/** The material beside the chat, once made; until then, where it will show. */
export function MaterialPane({ chat }: { chat: ReturnType<typeof useMaterialChat> }) {
  if (chat.phase === "done" && chat.item) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold text-foreground">{chat.label}</h2>
        <ContentView item={chat.item} />
      </div>
    );
  }
  const what = chat.label.toLowerCase();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>The {what} will show here</EmptyTitle>
        <EmptyDescription>{chat.phase === "writing" ? "The agent is at work." : "Once the agent has finished."}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
