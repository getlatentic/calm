import { useEffect, useRef } from "react";

import { ChatLayout } from "@/features/agent-chat/components/ChatLayout";
import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { useRouter } from "@/shared/router";

import { LessonChatTabs } from "../components/LessonChatTabs";
import { LessonComposer } from "../components/LessonComposer";
import { LessonThread } from "../components/LessonThread";
import { MaterialsPane } from "../components/MaterialsPane";
import { useLessonChat } from "../hooks/useLessonChat";
import { useLessonChats, useStartLessonChat } from "../hooks/useLessonChats";
import { useLessonMaterials } from "../hooks/useLessonMaterials";

function OpenChat({ lessonId, chatId }: { lessonId: string; chatId: string }) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const { materials, isLoading } = useLessonMaterials(lessonId);
  const chat = useLessonChat(lessonId, chatId, materials);
  const waiting = materials.filter((m) => m.newestVersion > (m.approvedVersion ?? 0)).length;

  return (
    <ChatLayout
      thread={
        <>
          <LessonChatTabs
            chats={chats.data ?? []}
            selected={chatId}
            onSelect={(next) => router.push(lessonChatsPath(lessonId, next))}
            onStart={() =>
              start.mutate(undefined, { onSuccess: (made) => router.push(lessonChatsPath(lessonId, made.chat_id)) })
            }
            starting={start.isPending}
          />
          <LessonThread chat={chat} materials={materials} />
        </>
      }
      composer={
        <LessonComposer
          materials={materials}
          attached={chat.attached}
          onToggle={chat.toggleAttached}
          onClear={chat.clearAttached}
          onSend={chat.submit}
          busy={chat.busy}
          onStop={chat.halt}
          isStopping={chat.isStopping}
          refused={chat.isRefused}
        />
      }
      pane={
        <MaterialsPane
          materials={materials}
          isLoading={isLoading}
          onChange={(contentId, version) => chat.toggleAttached({ contentId, version })}
        />
      }
      paneLabel="Materials"
      paneStatus={waiting > 0 ? `${waiting} to read` : null}
      arriving={false}
    />
  );
}

/**
 * ``/app/lessons/:id/chats`` and ``/app/lessons/:id/chats/:chatId``: a chat about the whole lesson,
 * its materials beside it on a wide screen and a tap away on a phone. Without a chat named, the
 * lesson's latest chat opens, or a first one is started.
 */
export function LessonChatPage({ lessonId, chatId }: { lessonId: string; chatId: string | null }) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const asked = useRef(false);
  const known = chats.data;

  useEffect(() => {
    if (chatId !== null || known === undefined || asked.current) return;
    asked.current = true;
    const latest = known[known.length - 1];
    if (latest) router.replace(lessonChatsPath(lessonId, latest.chat_id));
    else start.mutate(undefined, { onSuccess: (made) => router.replace(lessonChatsPath(lessonId, made.chat_id)) });
  }, [chatId, known, lessonId, router, start]);

  if (chatId === null) {
    return chats.isError ? (
      <p className="p-6 text-sm text-destructive">The chats could not be read.</p>
    ) : (
      <PageSkeleton label="Opening the chat" className="p-6" />
    );
  }
  return <OpenChat lessonId={lessonId} chatId={chatId} />;
}
