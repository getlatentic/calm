import { useEffect, useRef } from "react";

/** How close to the bottom counts as reading the latest message. */
const NEAR_BOTTOM_PX = 80;

/** Keeps an open chat scrolled to its latest message while the reader stays at the bottom. */
export function useChatScroll(open: boolean) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  useEffect(() => {
    const box = scroller.current;
    const inner = content.current;
    if (!open || box === null || inner === null) {
      return undefined;
    }
    box.scrollTop = box.scrollHeight;
    const onScroll = () => {
      pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    };
    const follow = new ResizeObserver(() => {
      if (pinned.current) {
        box.scrollTop = box.scrollHeight;
      }
    });
    follow.observe(inner);
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      follow.disconnect();
      box.removeEventListener("scroll", onScroll);
    };
  }, [open]);

  return { scroller, content };
}
