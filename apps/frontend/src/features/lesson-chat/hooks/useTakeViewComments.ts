import { useEffect, useEffectEvent } from "react";

import { COMMENT_EVENT, type ViewComment } from "@/features/mcp-app/viewMessage";

import type { Attached, Material } from "../lib/attachments";

import { commentAsMessage, markTaken } from "../lib/pickedVersion";

type Say = (text: string, attachments: readonly Attached[]) => Promise<void>;

/** A comment made in a page the chat shows is sent as a message, about the material the page shows. */
export function useTakeViewComments(say: Say, materials: readonly Material[], open: Attached | null) {
  const takeComment = useEffectEvent((comment: ViewComment) => {
    const message = commentAsMessage(comment, materials, open);
    if (message === null) {
      return;
    }
    markTaken(comment);
    void say(message.text, message.attached).catch(() => undefined);
  });
  useEffect(() => {
    const onComment = (event: Event) => takeComment((event as CustomEvent<ViewComment>).detail);
    window.addEventListener(COMMENT_EVENT, onComment);
    return () => window.removeEventListener(COMMENT_EVENT, onComment);
  }, []);
}
