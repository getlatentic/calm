import { useEffect, useRef, useState } from "react";

import { RevisionSummary } from "@/shared/components/renderer/RevisionSummary";
import { Button } from "@/shared/components/ui/Button";
import { Drawer } from "@/shared/components/ui/Drawer";

import type { Bubble } from "./chatState";
import { useContentChat } from "./useContentChat";

const STYLE: Record<Bubble["from"], string> = {
  teacher: "ml-8 border border-(--line) bg-(--accent-soft) text-(--ink)",
  agent: "mr-8 border border-(--line) bg-(--surface) text-(--ink)",
  status: "text-center text-xs text-(--muted)",
  error: "border border-[#e7c9c5] bg-(--danger-tint) text-(--danger-ink)",
};

function Line({ bubble }: { bubble: Bubble }) {
  return (
    <li className={`px-3 py-2 text-sm ${STYLE[bubble.from]}`}>
      {bubble.pointed ? (
        <p className="mb-1 border-l-2 border-(--accent) pl-2 text-xs text-(--muted)">
          {bubble.pointed}
        </p>
      ) : null}
      {bubble.from === "agent" ? (
        <RevisionSummary text={bubble.text} />
      ) : (
        <span className="whitespace-pre-wrap">{bubble.text}</span>
      )}
    </li>
  );
}

function Conversation({ contentId, open }: { contentId: string; open: boolean }) {
  const chat = useContentChat(contentId, open);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView?.({ block: "end" });
  }, [chat.bubbles.length]);

  const submit = () => {
    const comment = text.trim();
    if (!comment) return;
    chat.send(comment, { onSuccess: () => setText("") });
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <ul className="flex-1 space-y-2 overflow-y-auto" aria-live="polite">
        {chat.isLoading ? <li className="text-xs text-(--muted)">Loading…</li> : null}
        {chat.isError ? (
          <li className="text-xs text-(--danger-ink)">The conversation could not be read.</li>
        ) : null}
        {!chat.isLoading && chat.bubbles.length === 0 ? (
          <li className="text-xs text-(--muted)">
            Say what to change. The agent that wrote this carries on from where it was.
          </li>
        ) : null}
        {chat.bubbles.map((bubble) => (
          <Line key={bubble.id} bubble={bubble} />
        ))}
        <div ref={end} />
      </ul>
      {chat.sendError ? <p className="text-xs text-(--danger-ink)">{chat.sendError}</p> : null}
      <div className="space-y-2">
        <textarea
          value={text}
          rows={3}
          maxLength={4000}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="Message the agent"
          aria-label="Message the agent"
          className="w-full border border-(--line) bg-(--surface) p-2 text-sm outline-none focus:border-(--accent)"
        />
        <Button size="sm" isLoading={chat.sending} disabled={!text.trim()} onClick={submit}>
          {chat.working ? "Send (queued)" : "Send"}
        </Button>
      </div>
    </div>
  );
}

/** A button that opens the chat about one piece of content, for any type of content. */
export function ContentChat({ contentId }: { contentId: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        Chat with the agent
      </Button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Chat" side="right">
        <Conversation contentId={contentId} open={open} />
      </Drawer>
    </>
  );
}
