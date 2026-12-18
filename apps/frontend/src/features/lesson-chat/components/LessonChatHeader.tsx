import type { ReactNode } from "react";

import { MenuIcon, PanelRightOpenIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { useSidebar } from "@/shared/components/ui/sidebar";

import type { PlanStatus } from "../lib/boardView";
import type { LessonHeading } from "../lib/lessonHeading";

import { StatusPill } from "./BoardParts";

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
      <p className="truncate text-xs text-muted-foreground">{heading.place}</p>
    </hgroup>
  );
}

/** The lesson beside the chat: where its plan stands, and whether she closed the board. */
type LessonAside = { closed: boolean; onReopen: () => void; status: null | PlanStatus };

/** On a phone, where the plan stands, on a line of its own under the header; a wide screen has it on the board. */
function PhoneStatus({ status }: { status: null | PlanStatus }) {
  return (
    status && (
      <div className="flex shrink-0 border-b px-4 py-1.5 sm:px-5 lg:hidden">
        <StatusPill status={status} />
      </div>
    )
  );
}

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

/** Above a lesson's chat: the lesson it is about, and its chats to move between. */
export function LessonChatHeader({
  heading,
  chats,
  lesson,
}: {
  chats: ReactNode;
  heading: LessonHeading;
  lesson: LessonAside;
}) {
  return (
    <>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 sm:px-5" data-testid="lesson-chat-header">
        <MenuButton />
        <HeadingText heading={heading} />
        <nav aria-label="Chats" className="flex max-w-[48%] min-w-0 items-center">
          {chats}
        </nav>
        <ReopenBoardButton closed={lesson.closed} onReopen={lesson.onReopen} />
      </header>
      <PhoneStatus status={lesson.status} />
    </>
  );
}
