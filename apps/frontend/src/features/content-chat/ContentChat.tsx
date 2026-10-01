import { useEffect, useState } from "react";

import { Button } from "@/shared/components/ui/Button";
import { Drawer } from "@/shared/components/ui/Drawer";

import type { ChatHighlight } from "./chatApi";
import { ChatPicker } from "./ChatPicker";
import { ChatTranscript } from "./ChatTranscript";
import { useChatTranscript } from "./useChatTranscript";
import {
  useContentChats,
  useSendMessage,
  useStartChat,
  useStopChat,
} from "./useContentChats";

function Conversation({
  contentId,
  open,
  highlight,
  onSent,
}: {
  contentId: string;
  open: boolean;
  highlight: ChatHighlight | null;
  onSent: () => void;
}) {
  const chats = useContentChats(contentId, open);
  const start = useStartChat(contentId);
  const send = useSendMessage(contentId);
  const stop = useStopChat(contentId);
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const list = chats.data ?? [];
  const chatId =
    chosen && list.some((c) => c.chat_id === chosen)
      ? chosen
      : (list[0]?.chat_id ?? null);
  const { transcript, queued, addQueued, dropQueued, clearQueued } =
    useChatTranscript(contentId, open ? chatId : null);

  useEffect(() => {
    if (chatId !== null && chosen === null) setChosen(chatId);
  }, [chatId, chosen]);

  const submit = async () => {
    const message = text.trim();
    if (!message) return;
    setText("");
    addQueued(message);
    try {
      const target = chatId ?? (await start.mutateAsync(undefined)).chat_id;
      setChosen(target);
      await send.mutateAsync({ chatId: target, text: message, highlight });
      onSent();
    } catch {
      dropQueued(message);
      setText(message);
    }
  };

  const busy = transcript.working || queued.length > 0;
  const halt = () => {
    if (chatId === null) return;
    clearQueued();
    stop.mutate(chatId);
  };
  return (
    <div className="flex h-full flex-col gap-3">
      <ChatPicker
        chats={list}
        selected={chatId}
        onSelect={setChosen}
        onStart={() =>
          start.mutate(undefined, {
            onSuccess: (chat) => setChosen(chat.chat_id),
          })
        }
        starting={start.isPending}
      />
      {chats.isError ? (
        <p className="text-xs text-(--danger-ink)">
          The chats could not be read.
        </p>
      ) : null}
      {chatId === null && !chats.isLoading ? (
        <p className="text-xs text-(--muted)">
          Say what to change. The agent that wrote this carries on from where it
          was.
        </p>
      ) : null}
      <ChatTranscript transcript={transcript} queued={queued} />
      {highlight ? (
        <p className="line-clamp-2 border border-(--line) bg-(--sunken) p-2 text-xs text-(--ink-2)">
          <span className="font-semibold">Pointing at:</span>{" "}
          {highlight.selected_text}
        </p>
      ) : null}
      {send.isError || start.isError ? (
        <p className="text-xs text-(--danger-ink)">
          The message was refused. Try again.
        </p>
      ) : null}
      <div className="space-y-2">
        <textarea
          value={text}
          rows={3}
          maxLength={4000}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void submit();
            }
          }}
          placeholder="Message the agent"
          aria-label="Message the agent"
          className="w-full border border-(--line) bg-(--surface) p-2 text-sm outline-none focus:border-(--accent)"
        />
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            disabled={!text.trim()}
            onClick={() => void submit()}
          >
            {busy ? "Send (queued)" : "Send"}
          </Button>
          {busy && chatId !== null ? (
            <Button
              size="sm"
              variant="danger"
              isLoading={stop.isPending}
              onClick={halt}
            >
              Stop
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * A button that opens the chats about one piece of content, for any type of content. A page that
 * lets the teacher select part of the content passes it as `highlight`, which goes with the
 * next message and is cleared by `onSent`.
 */
export function ContentChat({
  contentId,
  highlight = null,
  onSent = () => undefined,
}: {
  contentId: string;
  highlight?: ChatHighlight | null;
  onSent?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Chat with the agent
      </Button>
      <Drawer
        open={open}
        onClose={() => setOpen(false)}
        title="Chat"
        side="right"
        width="w-[560px] max-w-[94vw]"
      >
        <Conversation
          contentId={contentId}
          open={open}
          highlight={highlight}
          onSent={onSent}
        />
      </Drawer>
    </>
  );
}
