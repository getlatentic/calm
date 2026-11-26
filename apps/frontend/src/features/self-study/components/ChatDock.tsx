import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { MessageCircleIcon, XIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

/** How close to the bottom counts as reading the latest message. */
const NEAR_BOTTOM_PX = 80;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A check-in is waiting and the chat is closed: the launcher ripples and a preview shows. */
  waiting: boolean;
  /** The panel, which gaze on it counts as neither on nor away from the lesson. */
  panelRef: RefObject<HTMLElement | null>;
  /** The launcher, which the guided tour points to. */
  launcherRef: RefObject<HTMLDivElement | null>;
  footer: ReactNode;
  children: ReactNode;
}

/**
 * The conversation as a round launcher in the corner, always there. It opens a panel over the
 * page, so the lesson never moves; a waiting check-in makes the launcher ripple and shows a
 * one-line preview above it.
 */
export function ChatDock({ open, onOpenChange, waiting, panelRef, launcherRef, footer, children }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  useEffect(() => {
    const box = scroller.current;
    const inner = content.current;
    if (!open || box === null || inner === null) return;
    box.scrollTop = box.scrollHeight;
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
  }, [open]);

  return (
    <>
      <section
        ref={panelRef}
        aria-label="Chat"
        hidden={!open}
        data-testid="chat-panel"
        className="fixed inset-x-2 bottom-24 z-40 flex max-h-[min(38rem,calc(100svh-8rem))] origin-bottom-right animate-in flex-col overflow-hidden rounded-2xl border border-line bg-bg shadow-2xl duration-200 zoom-in-90 fade-in sm:inset-x-auto sm:right-6 sm:w-[24rem] motion-reduce:animate-none"
      >
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">Ask about this lesson</h2>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close chat"
            className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-sunken hover:text-ink focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
          >
            <XIcon className="size-4" />
          </button>
        </header>
        <div ref={scroller} className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-4">
          <div ref={content} className="flex flex-col gap-3.5 pb-3">
            {children}
          </div>
        </div>
        <div className="grid gap-2.5 px-4 pb-4">{footer}</div>
      </section>

      <div ref={launcherRef} className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
        {waiting && !open ? (
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            data-testid="checkin-peek"
            className="grid max-w-64 animate-in gap-0.5 rounded-2xl rounded-br-sm border border-line bg-surface px-3.5 py-2.5 text-left text-sm text-ink shadow-lg duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
          >
            <span className="text-[11px] font-semibold tracking-wide text-accent-deep uppercase">Check-in</span>
            Would you like a quick check-in?
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => onOpenChange(!open)}
          aria-label={open ? "Close chat" : waiting ? "Open chat: a check-in is waiting" : "Open chat"}
          aria-expanded={open}
          data-testid="chat-launcher"
          className={cn(
            "relative grid size-14 place-items-center rounded-full text-white transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-accent/40",
            "bg-[radial-gradient(circle_at_32%_28%,#5fb6e2_0%,var(--accent)_45%,var(--accent-bright)_100%)] shadow-[0_10px_24px_rgba(31,112,153,0.35),inset_0_-4px_8px_rgba(0,0,0,0.18),inset_0_3px_6px_rgba(255,255,255,0.35)]",
          )}
        >
          {waiting && !open ? (
            <>
              <span className="absolute inset-0 animate-[chat-wave_1.8s_ease-out_infinite] rounded-full border-2 border-accent motion-reduce:hidden" aria-hidden />
              <span className="absolute inset-0 animate-[chat-wave_1.8s_ease-out_0.9s_infinite] rounded-full border-2 border-accent motion-reduce:hidden" aria-hidden />
              <span className="absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-surface bg-warning px-1 text-xs font-semibold text-ink" aria-hidden>
                1
              </span>
            </>
          ) : null}
          {open ? <XIcon className="size-6" /> : <MessageCircleIcon className="size-6" />}
        </button>
      </div>
    </>
  );
}
