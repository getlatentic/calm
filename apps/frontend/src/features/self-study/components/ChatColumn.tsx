import { forwardRef, useEffect, useRef, type ReactNode } from "react";

/** How close to the bottom counts as reading the latest message. */
const NEAR_BOTTOM_PX = 80;

/**
 * The conversation column: on a wide screen, messages build up from the bottom, as in a chat, and
 * older ones scroll up out of view; new content scrolls into view unless the learner has scrolled
 * up to read. On a narrow screen it simply sits above the note.
 */
export const ChatColumn = forwardRef<HTMLElement, { children: ReactNode; footer: ReactNode }>(function ChatColumn({ children, footer }, ref) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  useEffect(() => {
    const box = scroller.current;
    const inner = content.current;
    if (box === null || inner === null) return;
    const onScroll = () => {
      pinned.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
    };
    const follow = new ResizeObserver(() => {
      if (pinned.current) box.scrollTop = box.scrollHeight;
    });
    follow.observe(inner);
    box.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      follow.disconnect();
      box.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section ref={ref} aria-label="Conversation" className="flex flex-col border-line lg:min-h-0 lg:w-[28rem] lg:shrink-0 lg:border-r">
      <div ref={scroller} className="relative flex flex-col px-5 pt-5 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        <div ref={content} className="mt-auto flex flex-col gap-3.5 pb-3">
          {children}
        </div>
      </div>
      <div className="grid gap-2.5 px-5 pb-5">{footer}</div>
    </section>
  );
});
