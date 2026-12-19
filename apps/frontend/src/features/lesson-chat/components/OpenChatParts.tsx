import { useShowChat } from "@/features/agent-chat/components/ChatLayout";

import type { useOpenChatScreen } from "../hooks/useOpenChatScreen";
import type { LessonHeading } from "../lib/lessonHeading";

import { LessonBoard } from "./LessonBoard";
import { LessonChatHeader } from "./LessonChatHeader";
import { LessonComposer } from "./LessonComposer";
import { LessonThread } from "./LessonThread";
import { MaterialsPane } from "./MaterialsPane";
import { NewChatButton } from "./NewChatButton";

type Screen = ReturnType<typeof useOpenChatScreen>;

/** Above the chat: the lesson it is about, and a way to start a new chat. */
export function OpenChatHeader({ screen, heading }: { heading: LessonHeading; screen: Screen }) {
  const newChat = screen.isEmpty ? null : <NewChatButton onStart={screen.startChat} />;
  const { pane } = screen;
  const lesson = { closed: pane.closed, onReopen: pane.reopen };
  return <LessonChatHeader heading={heading} lesson={lesson} newChat={newChat} />;
}

/** What is said in the chat. */
export function OpenChatThread({ screen }: { screen: Screen }) {
  return (
    <LessonThread
      actions={{ onOpen: screen.openMaterial, sizeOf: screen.pane.sizeOf }}
      chat={screen.chat}
      materials={screen.materials}
    />
  );
}

/** The message box, with the chat's attachments and its stop button. */
export function OpenChatComposer({ screen }: { screen: Screen }) {
  const { chat } = screen;
  return (
    <LessonComposer
      attachments={{
        materials: screen.materials,
        attached: chat.attached,
        onClear: chat.clearAttached,
      }}
      sending={{
        onSend: chat.submit,
        busy: chat.busy,
        onStop: chat.halt,
        isStopping: chat.isStopping,
        refusal: chat.refusal,
        started: screen.started,
      }}
    />
  );
}

/** The lesson board beside the chat, or the material opened from it. */
export function OpenChatPane({ screen }: { screen: Screen }) {
  const showChat = useShowChat();
  /** Asking the agent from the board brings the chat into view on a phone, so she sees it begin. */
  const inChat =
    <Args extends unknown[]>(act: (...args: Args) => void) =>
    (...args: Args) => {
      showChat?.();
      act(...args);
    };
  const board = (
    <LessonBoard
      lessonId={screen.lessonId}
      making={{
        busy: screen.chat.transcript.working,
        toMake: screen.toMake,
        onMake: inChat(screen.make),
        onOpen: screen.openMaterial,
        onAsk: inChat(screen.askAgent),
        onClose: screen.pane.close,
      }}
    />
  );
  return (
    <MaterialsPane
      board={board}
      navigate={{
        chatNameOf: screen.chatNameOf,
        onOpen: screen.openMaterial,
        onClose: screen.closeMaterial,
        onChange: screen.changeAttached,
      }}
      shown={{ materials: screen.materials, isLoading: screen.isLoading, open: screen.open }}
    />
  );
}
