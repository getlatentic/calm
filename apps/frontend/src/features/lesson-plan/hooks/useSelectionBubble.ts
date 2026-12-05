import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useState } from "react";

import { isPlainEnter } from "../lib/keys";
import { askedRequestOf, bubblePositionOf } from "../lib/selectionBubble";

/** Leaves the bubble when the mouse goes down outside it or Escape is pressed. */
function useDismissOutside(onDismiss: () => void) {
  useEffect(() => {
    const away = (event: Event) => {
      if (!(event.target as Element | null)?.closest("[data-selection-bubble]")) {
        onDismiss();
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onDismiss();
      }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [onDismiss]);
}

/** The bubble at the selected text: choosing to ask, the request being written, sending it, leaving it. */
export function useSelectionBubble({
  rect,
  onAsk,
  onDismiss,
}: {
  onAsk: (request: string) => void;
  onDismiss: () => void;
  rect: DOMRect;
}) {
  const [asking, setAsking] = useState(false);
  const [request, setRequest] = useState("");

  useDismissOutside(onDismiss);

  const asked = askedRequestOf(request);
  const send = () => {
    if (asked !== null) {
      onAsk(asked);
    }
  };

  return {
    position: bubblePositionOf(rect),
    asking,
    request,
    sendDisabled: asked === null,
    startAsking: () => setAsking(true),
    setRequest,
    send,
    sendOnEnter: (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
      if (!isPlainEnter(event)) {
        return;
      }
      event.preventDefault();
      send();
    },
  };
}

export type SelectionBubbleState = ReturnType<typeof useSelectionBubble>;
