import { useEffect, useEffectEvent, useRef, useState } from "react";

import { ChatLayout } from "@/features/agent-chat/components/ChatLayout";
import { ASK, lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { useRouter, useSearchParams } from "@/shared/router";

import { LessonChatPicker } from "../components/LessonChatPicker";
import { LessonComposer } from "../components/LessonComposer";
import { LessonIntro } from "../components/LessonIntro";
import { isEmpty, LessonThread } from "../components/LessonThread";
import { MaterialsPane } from "../components/MaterialsPane";
import { useLessonChat } from "../hooks/useLessonChat";
import { useLessonChats, useStartLessonChat } from "../hooks/useLessonChats";
import { useLessonMaterials } from "../hooks/useLessonMaterials";
import type { Attached } from "../lib/attachments";
import { lessonChatName } from "../lib/chatList";
import { latestShown } from "../lib/latestShown";
import { makeRequest } from "../lib/notMade";

function OpenChat({ lessonId, chatId }: { lessonId: string; chatId: string }) {
  const router = useRouter();
  const chats = useLessonChats(lessonId);
  const start = useStartLessonChat(lessonId);
  const { materials, toMake, planState, isLoading } = useLessonMaterials(lessonId);
  const [open, setOpen] = useState<Attached | null>(null);
  const chat = useLessonChat(lessonId, chatId, materials, open);
  const waiting = materials.filter((m) => m.newestVersion > (m.approvedVersion ?? 0)).length;

  // What the chat last showed opens beside it, at the version it showed.
  const shown = latestShown(chat.transcript.lines);
  const shownId = shown?.lineId ?? null;
  const openShown = useEffectEvent(() => {
    if (shown) setOpen({ contentId: shown.contentId, version: shown.version });
  });
  useEffect(() => {
    if (shownId !== null) openShown();
  }, [shownId]);

  // Sent here from a page that asks the agent for something: said once, then the address is clean.
  const asked = useSearchParams().get(ASK);
  const sent = useRef(false);
  const sendAsked = useEffectEvent(() => {
    if (asked === null || sent.current) return;
    sent.current = true;
    void chat.ask(asked);
    router.replace(lessonChatsPath(lessonId, chatId));
  });
  useEffect(() => {
    if (asked !== null) sendAsked();
  }, [asked]);

  const names = new Map((chats.data ?? []).map((c) => [c.chat_id, lessonChatName(c)]));
  const labelOf = (contentId: string) => materials.find((m) => m.contentId === contentId)?.label;
  const openMaterial = (contentId: string, version: number | null) =>
    setOpen({ contentId, version: version ?? materials.find((m) => m.contentId === contentId)?.newestVersion ?? 1 });

  return (
    <ChatLayout
      thread={
        <>
          <LessonChatPicker
            chats={chats.data ?? []}
            selected={chatId}
            labelOf={labelOf}
            onSelect={(next) => router.push(lessonChatsPath(lessonId, next))}
            onStart={() =>
              start.mutate(undefined, { onSuccess: (made) => router.push(lessonChatsPath(lessonId, made.chat_id)) })
            }
            starting={start.isPending}
          />
          <LessonThread chat={chat} materials={materials} onOpen={openMaterial} />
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
          open={open}
          chatNameOf={(id) => names.get(id) ?? null}
          onOpen={openMaterial}
          onClose={() => setOpen(null)}
          onChange={(contentId, version) => chat.attach({ contentId, version })}
          toMake={toMake}
          onMake={(item) => void chat.ask(makeRequest(item.label))}
          planState={planState}
        />
      }
      intro={
        isEmpty(chat) ? <LessonIntro toMake={toMake} onMake={(item) => void chat.ask(makeRequest(item.label))} /> : undefined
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

  const request = useSearchParams().get(ASK);
  useEffect(() => {
    if (chatId !== null || known === undefined || asked.current) return;
    asked.current = true;
    const to = (id: string) =>
      lessonChatsPath(lessonId, id) + (request === null ? "" : `?${ASK}=${encodeURIComponent(request)}`);
    const latest = known[known.length - 1];
    // Something asked for starts a chat of its own; otherwise the latest chat opens.
    if (latest && request === null) router.replace(to(latest.chat_id));
    else start.mutate(undefined, { onSuccess: (made) => router.replace(to(made.chat_id)) });
  }, [chatId, known, lessonId, request, router, start]);

  if (chatId === null) {
    return chats.isError ? (
      <p className="p-6 text-sm text-destructive">The chats could not be read.</p>
    ) : (
      <PageSkeleton label="Opening the chat" className="p-6" />
    );
  }
  return <OpenChat lessonId={lessonId} chatId={chatId} />;
}
