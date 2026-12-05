import type { ReactNode, RefObject } from "react";

import { MessageCircleIcon, XIcon } from "lucide-react";

import { cn } from "@/shared/lib/utils";

import { launcherLabel, showsWaiting } from "../services/chatLauncher";

type ChatPanelProps = {
  children: ReactNode;
  open: boolean;
  panelRef: RefObject<HTMLElement | null>;
};

export function ChatPanel({ panelRef, open, children }: ChatPanelProps) {
  const closed = !open;
  return (
    <section
      ref={panelRef}
      aria-label="Chat"
      className="border-line bg-bg fixed inset-x-2 bottom-24 z-40 flex max-h-[min(38rem,calc(100svh-8rem))] origin-bottom-right animate-in flex-col overflow-hidden rounded-2xl border shadow-2xl duration-200 zoom-in-90 fade-in motion-reduce:animate-none sm:inset-x-auto sm:right-6 sm:w-[24rem]"
      data-testid="chat-panel"
      hidden={closed}
    >
      {children}
    </section>
  );
}

export function ChatHeader({ onClose }: { onClose: () => void }) {
  return (
    <header className="border-line bg-surface flex items-center justify-between border-b px-4 py-3">
      <h2 className="text-ink text-sm font-semibold">Ask about this lesson</h2>
      <button
        aria-label="Close chat"
        className="text-ink-2 hover:bg-sunken hover:text-ink grid size-8 place-items-center rounded-lg focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none"
        type="button"
        onClick={onClose}
      >
        <XIcon className="size-4" />
      </button>
    </header>
  );
}

type MessagesProps = {
  children: ReactNode;
  contentRef: RefObject<HTMLDivElement | null>;
  scrollerRef: RefObject<HTMLDivElement | null>;
};

export function Messages({ scrollerRef, contentRef, children }: MessagesProps) {
  return (
    <div ref={scrollerRef} className="relative min-h-0 flex-1 overflow-y-auto px-4 pt-4">
      <div ref={contentRef} className="flex flex-col gap-3.5 pb-3">
        {children}
      </div>
    </div>
  );
}

export function ChatFooter({ children }: { children: ReactNode }) {
  return <div className="grid gap-2.5 px-4 pb-4">{children}</div>;
}

export function Launcher({
  launcherRef,
  children,
}: {
  children: ReactNode;
  launcherRef: RefObject<HTMLDivElement | null>;
}) {
  return (
    <div ref={launcherRef} className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {children}
    </div>
  );
}

export function CheckinPeek({ onClick }: { onClick: () => void }) {
  return (
    <button
      className="border-line bg-surface text-ink grid max-w-64 animate-in gap-0.5 rounded-2xl rounded-br-sm border px-3.5 py-2.5 text-left text-sm shadow-lg duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
      data-testid="checkin-peek"
      type="button"
      onClick={onClick}
    >
      <span className="text-accent-deep text-[11px] font-semibold tracking-wide uppercase">Check-in</span>
      Would you like a quick check-in?
    </button>
  );
}

type LauncherButtonProps = {
  onToggle: () => void;
  open: boolean;
  waiting: boolean;
};

function WaitingMark() {
  return (
    <>
      <span
        aria-hidden
        className="absolute inset-0 animate-[chat-wave_1.8s_ease-out_infinite] rounded-full border-2 border-accent motion-reduce:hidden"
      />
      <span
        aria-hidden
        className="absolute inset-0 animate-[chat-wave_1.8s_ease-out_0.9s_infinite] rounded-full border-2 border-accent motion-reduce:hidden"
      />
      <span
        aria-hidden
        className="border-surface text-ink absolute -top-0.5 -right-0.5 grid h-5 min-w-5 place-items-center rounded-full border-2 bg-warning px-1 text-xs font-semibold"
      >
        1
      </span>
    </>
  );
}

export function LauncherButton({ open, waiting, onToggle }: LauncherButtonProps) {
  const label = launcherLabel(open, waiting);
  const marked = showsWaiting(open, waiting);
  const Icon = open ? XIcon : MessageCircleIcon;
  return (
    <button
      aria-expanded={open}
      aria-label={label}
      className={cn(
        "relative grid size-14 place-items-center rounded-full text-white transition-transform outline-none hover:-translate-y-0.5 focus-visible:ring-4 focus-visible:ring-accent/40",
        "bg-[radial-gradient(circle_at_32%_28%,#5fb6e2_0%,var(--accent)_45%,var(--accent-bright)_100%)] shadow-[0_10px_24px_rgba(31,112,153,0.35),inset_0_-4px_8px_rgba(0,0,0,0.18),inset_0_3px_6px_rgba(255,255,255,0.35)]",
      )}
      data-testid="chat-launcher"
      type="button"
      onClick={onToggle}
    >
      {marked && <WaitingMark />}
      <Icon className="size-6" />
    </button>
  );
}
