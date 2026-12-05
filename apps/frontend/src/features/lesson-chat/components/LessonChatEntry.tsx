import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { OverlineSection } from "@/shared/components/ui/Overline";
import { RuledLink, RuledList } from "@/shared/components/ui/RuledList";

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
  const startHint = recent.length === 0 ? "Start a chat" : "Open latest";
  return (
    <OverlineSection label="Lesson chats" title="Whole lesson" level="h3">
      <RuledList>
        {recent.map((chat) => (
          <RuledLink
            key={chat.chat_id}
            href={lessonChatsPath(lessonId, chat.chat_id)}
            title={lessonChatName(chat)}
            hint={chatSubtitle(chat, labelOf, now)}
            stacked
          />
        ))}
        <RuledLink
          href={lessonChatsPath(lessonId)}
          title="Chat about the lesson"
          hint={startHint}
        />
      </RuledList>
    </OverlineSection>
  );
}
