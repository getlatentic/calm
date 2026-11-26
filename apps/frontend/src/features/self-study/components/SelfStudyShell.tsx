import { useState, type ReactNode } from "react";
import { PanelLeftIcon } from "lucide-react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";
import { cn } from "@/shared/lib/utils";
import { useMySessions } from "@/features/self-study/hooks/useSelfStudy";
import { sessionPath, TRY_HOME } from "@/features/self-study/paths";

interface Props {
  title?: string;
  activeId?: string;
  /** Studying needs the width, so a session page starts with the sidebar closed. */
  sidebarOpen?: boolean;
  children: ReactNode;
}

/**
 * The self-study frame: a sidebar with the guest's own sessions, a bar leading home, and the page.
 * There is no account: what a guest made stays with this browser.
 */
export function SelfStudyShell({ title, activeId, sidebarOpen = true, children }: Props) {
  const { data: sessions = [] } = useMySessions();
  const [open, setOpen] = useState(sidebarOpen);
  return (
    <div className="flex h-svh bg-bg">
      <aside className={cn("hidden w-[14.5rem] shrink-0 flex-col gap-1 overflow-y-auto bg-sunken px-4 py-5", open && "lg:flex")} data-testid="self-study-sidebar">
        <Link href={TRY_HOME} className="mb-5 px-2.5" aria-label="CALM self-study home">
          <Wordmark compact />
        </Link>
        <p className="px-2.5 text-xs font-semibold text-ink-2">Self-study</p>
        <Link href={TRY_HOME} className={cn("rounded-lg px-2.5 py-1.5 text-sm", !activeId && "bg-surface font-medium")}>
          New topic
        </Link>
        {sessions.length > 0 ? <p className="mt-4 px-2.5 text-xs font-semibold text-ink-2">Your self-study</p> : null}
        {sessions.map((session) => (
          <Link
            key={session.session_id}
            href={sessionPath(session.session_id)}
            className={cn("truncate rounded-lg px-2.5 py-1.5 text-sm text-ink", session.session_id === activeId && "bg-surface font-medium")}
          >
            {session.title}
          </Link>
        ))}
        <p className="mt-auto px-2.5 text-xs text-ink-2">Guest · kept in this browser</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4 text-sm sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-label={open ? "Hide sidebar" : "Show sidebar"}
            aria-expanded={open}
            className="hidden size-7 place-items-center rounded-md text-ink-2 hover:bg-sunken hover:text-ink focus-visible:ring-3 focus-visible:ring-accent/50 focus-visible:outline-none lg:grid"
          >
            <PanelLeftIcon className="size-4" />
          </button>
          <Link href={TRY_HOME} className={cn("shrink-0 whitespace-nowrap", title ? "text-ink-2 hover:text-ink" : "font-medium text-ink")}>
            Self-study
          </Link>
          {title ? (
            <>
              <span className="text-faint" aria-hidden>
                ›
              </span>
              <span className="truncate font-medium text-ink">{title}</span>
            </>
          ) : null}
          <span className="ml-auto shrink-0 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-deep" data-testid="research-preview">
            Research preview
          </span>
        </header>
        <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
