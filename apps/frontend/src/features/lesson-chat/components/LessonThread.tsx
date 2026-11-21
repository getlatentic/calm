import { ChatTranscript } from "@/features/content-chat/ChatTranscript";

import type { Material } from "../lib/attachments";
import type { useLessonChat } from "../hooks/useLessonChat";

type LessonChat = ReturnType<typeof useLessonChat>;

/** What is said in a lesson chat; before anything is, what to ask for. */
export function LessonThread({ chat, materials }: { chat: LessonChat; materials: readonly Material[] }) {
  const empty = chat.transcript.lines.length === 0 && chat.queued.length === 0 && !chat.transcript.working;
  if (empty) {
    return (
      <div className="flex flex-col gap-1 py-6 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Ask for a material, or a change to one.</p>
        <p>Attach a material to say which version to change.</p>
      </div>
    );
  }
  return (
    <ChatTranscript
      transcript={chat.transcript}
      queued={chat.queued}
      nameOf={(contentId) => materials.find((m) => m.contentId === contentId)?.label}
    />
  );
}
