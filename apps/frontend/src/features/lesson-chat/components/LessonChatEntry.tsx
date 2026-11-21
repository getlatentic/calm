import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { Link } from "@/shared/router";

import { useLessonChats } from "../hooks/useLessonChats";

/** The way into the chats about the whole lesson, where the agent makes and changes any material. */
export function LessonChatEntry({ lessonId }: { lessonId: string }) {
  const chats = useLessonChats(lessonId);
  const count = chats.data?.length ?? 0;
  return (
    <section aria-label="Lesson chat" className="flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
        Whole lesson
      </h3>
      <Link
        href={lessonChatsPath(lessonId)}
        className="flex items-center justify-between gap-3 border border-border px-3 py-2.5 text-sm hover:bg-muted"
      >
        <span className="font-semibold text-foreground">Chat about the lesson</span>
        <span className="text-xs text-muted-foreground">
          {count === 0 ? "Start a chat" : count === 1 ? "Open chat" : `${count} chats`}
        </span>
      </Link>
    </section>
  );
}
