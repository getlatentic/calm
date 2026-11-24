import type { ReactNode } from "react";

import { Wordmark } from "@/shared/brand/Wordmark";
import { Link } from "@/shared/router";
import { cn } from "@/shared/lib/utils";
import { useMySessions } from "@/features/self-study/hooks/useSelfStudy";

/**
 * The self-study frame: a sidebar with the guest's own sessions, a bar leading home, and the page.
 * There is no account: what a guest made stays with this browser.
 */
export function SelfStudyShell({ title, activeId, children }: { title?: string; activeId?: string; children: ReactNode }) {
  const { data: sessions = [] } = useMySessions();
  return (
    <div className="flex min-h-svh bg-bg">
      <aside className="hidden w-[14.5rem] shrink-0 flex-col gap-1 bg-sunken px-4 py-5 lg:flex">
        <Link href="/self-study" className="mb-5 px-2.5" aria-label="CALM self-study home">
          <Wordmark compact />
        </Link>
        <p className="px-2.5 text-xs font-semibold text-ink-2">Self-study</p>
        <Link href="/self-study" className={cn("rounded-lg px-2.5 py-1.5 text-sm", !activeId && "bg-surface font-medium")}>
          New topic
        </Link>
        {sessions.length > 0 ? <p className="mt-4 px-2.5 text-xs font-semibold text-ink-2">Your self-study</p> : null}
        {sessions.map((session) => (
          <Link
            key={session.session_id}
            href={`/self-study/${session.session_id}`}
            className={cn("truncate rounded-lg px-2.5 py-1.5 text-sm text-ink", session.session_id === activeId && "bg-surface font-medium")}
          >
            {session.title}
          </Link>
        ))}
        <p className="mt-auto px-2.5 text-xs text-ink-2">Guest · kept in this browser</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4 text-sm sm:px-6">
          <Link href="/self-study" className={cn("shrink-0 whitespace-nowrap", title ? "text-ink-2 hover:text-ink" : "font-medium text-ink")}>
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
        </header>
        {children}
      </div>
    </div>
  );
}
