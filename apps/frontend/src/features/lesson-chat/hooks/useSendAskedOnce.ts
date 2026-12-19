import { useEffect, useEffectEvent, useRef } from "react";

import { ASK, lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { useRouter, useSearchParams } from "@/shared/router";

/** Sent here from a page that asks the agent for something: said once, then the address is clean; a new chat is opened by saying it. */
export function useSendAskedOnce(lessonId: string, chatId: null | string, ask: (request: string) => unknown) {
  const router = useRouter();
  const asked = useSearchParams().get(ASK);
  const sent = useRef(false);
  const sendAsked = useEffectEvent(() => {
    if (asked === null || sent.current) {
      return;
    }
    sent.current = true;
    void ask(asked);
    if (chatId !== null) {
      router.replace(lessonChatsPath(lessonId, chatId));
    }
  });
  useEffect(() => {
    if (asked !== null) {
      sendAsked();
    }
  }, [asked]);
}
