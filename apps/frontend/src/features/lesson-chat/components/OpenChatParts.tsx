import type { useOpenChatScreen } from "../hooks/useOpenChatScreen";
import type { LessonHeading } from "../lib/lessonHeading";

import { LessonBoard } from "./LessonBoard";
import { LessonChatHeader } from "./LessonChatHeader";
import { LessonChatPicker } from "./LessonChatPicker";
import { LessonComposer } from "./LessonComposer";
import { LessonThread } from "./LessonThread";
import { MaterialsPane } from "./MaterialsPane";

type Screen = ReturnType<typeof useOpenChatScreen>;

/** Above the chat: the lesson it is about, and the lesson's chats. */
export function OpenChatHeader({ screen, heading }: { heading: LessonHeading; screen: Screen }) {
  const picker = (
    <LessonChatPicker
      choices={{
        chats: screen.chatList,
        selected: screen.chatId,
        labelOf: screen.labelOf,
        onSelect: screen.selectChat,
      }}
      isEmpty={screen.isEmpty}
      starting={screen.starting}
      onStart={screen.startChat}
    />
  );
  const { pane } = screen;
  const lesson = { status: pane.planStatus, closed: pane.closed, onReopen: pane.reopen };
  return <LessonChatHeader chats={picker} heading={heading} lesson={lesson} />;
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
  const board = (
    <LessonBoard
      lessonId={screen.lessonId}
      making={{
        busy: screen.chat.transcript.working,
        toMake: screen.toMake,
        onMake: screen.make,
        onOpen: screen.openMaterial,
        onAsk: screen.askAgent,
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
