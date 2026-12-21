import type { ReactNode } from "react";

import { MenuIcon, PanelRightOpenIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { useSidebar } from "@/shared/components/ui/sidebar";
import { Link } from "@/shared/router";

import type { LessonHeading } from "../lib/lessonHeading";

/** On a phone the sidebar is a menu; the chat's header is where it opens from. */
function MenuButton() {
  const { isMobile, toggleSidebar } = useSidebar();
  if (!isMobile) {
    return null;
  }
  return (
    <Button aria-label="Open menu" className="-ml-1" size="icon-sm" variant="ghost" onClick={toggleSidebar}>
      <MenuIcon />
    </Button>
  );
}

function HeadingText({ heading }: { heading: LessonHeading }) {
  return (
    <hgroup className="min-w-0 flex-1">
      <h1 className="truncate text-[15px] leading-tight font-semibold">{heading.title}</h1>
      {heading.place && (
        <p className="truncate text-xs text-muted-foreground">
          <Link className="hover:text-foreground hover:underline" href="/app/chat">
            {heading.place}
          </Link>
        </p>
      )}
    </hgroup>
  );
}

/** The lesson beside the chat: whether she closed the board. */
type LessonAside = { closed: boolean; onReopen: () => void };

function ReopenBoardButton({ closed, onReopen }: { closed: boolean; onReopen: () => void }) {
  if (!closed) {
    return null;
  }
  return (
    <Button aria-label="Show the lesson" size="icon-sm" variant="outline" onClick={onReopen}>
      <PanelRightOpenIcon />
    </Button>
  );
}

/** Above a lesson's chat: the lesson it is about, and a way to start a new chat once this one has begun. */
export function LessonChatHeader({
  heading,
  lesson,
  newChat,
}: {
  heading: LessonHeading;
  lesson: LessonAside;
  newChat: ReactNode;
}) {
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 sm:px-5" data-testid="lesson-chat-header">
      <MenuButton />
      <HeadingText heading={heading} />
      {newChat}
      <ReopenBoardButton closed={lesson.closed} onReopen={lesson.onReopen} />
    </header>
  );
}
