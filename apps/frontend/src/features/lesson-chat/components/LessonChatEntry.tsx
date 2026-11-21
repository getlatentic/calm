import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { Link } from "@/shared/router";

import { useLessonChats } from "../hooks/useLessonChats";
import { useNow } from "../hooks/useNow";
import { useLessonMaterials } from "../hooks/useLessonMaterials";
import { byRecent, chatSubtitle, lessonChatName } from "../lib/chatList";

/** Most chats listed on the lesson page; the rest are a click away in the chat. */
const SHOWN = 5;

/**
 * The chats about the whole lesson, where the agent makes and changes any material: each with
 * what it made and when, and a way to start another.
 */
export function LessonChatEntry({ lessonId }: { lessonId: string }) {
  const chats = useLessonChats(lessonId);
  const { materials } = useLessonMaterials(lessonId);
  const labelOf = (contentId: string) => materials.find((m) => m.contentId === contentId)?.label;
  const recent = byRecent(chats.data ?? []).slice(0, SHOWN);
  const now = useNow();
  return (
    <section aria-label="Lesson chats" className="flex flex-col gap-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">
        Whole lesson
      </h3>
      <ul className="flex flex-col border border-border">
        {recent.map((chat) => (
          <li key={chat.chat_id} className="border-t border-border first:border-t-0">
            <Link
              href={lessonChatsPath(lessonId, chat.chat_id)}
              className="flex flex-col gap-0.5 px-3 py-2.5 text-sm hover:bg-muted"
            >
              <span className="font-semibold text-foreground">{lessonChatName(chat)}</span>
              <span className="text-xs text-muted-foreground">{chatSubtitle(chat, labelOf, now)}</span>
            </Link>
          </li>
        ))}
        <li className="border-t border-border first:border-t-0">
          <Link
            href={lessonChatsPath(lessonId)}
            className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-muted"
          >
            <span className="font-semibold text-foreground">Chat about the lesson</span>
            <span className="text-xs text-muted-foreground">
              {recent.length === 0 ? "Start a chat" : "Open latest"}
            </span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
