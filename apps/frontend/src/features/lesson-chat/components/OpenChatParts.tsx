import type { useOpenChatScreen } from "../hooks/useOpenChatScreen";

import { LessonChatPicker } from "./LessonChatPicker";
import { LessonComposer } from "./LessonComposer";
import { LessonThread } from "./LessonThread";
import { MaterialsPane } from "./MaterialsPane";

type Screen = ReturnType<typeof useOpenChatScreen>;

/** The chat picker above what is said in the chat. */
export function OpenChatThread({ screen }: { screen: Screen }) {
  return (
    <>
      <LessonChatPicker
        choices={{
          chats: screen.chatList,
          selected: screen.chatId,
          labelOf: screen.labelOf,
          onSelect: screen.selectChat,
        }}
        starting={screen.starting}
        onStart={screen.startChat}
      />
      <LessonThread chat={screen.chat} materials={screen.materials} onOpen={screen.openMaterial} />
    </>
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
        onToggle: chat.toggleAttached,
        onClear: chat.clearAttached,
      }}
      sending={{
        onSend: chat.submit,
        busy: chat.busy,
        onStop: chat.halt,
        isStopping: chat.isStopping,
        refused: chat.isRefused,
      }}
    />
  );
}

/** The lesson's materials beside the chat, and the one open. */
export function OpenChatPane({ screen }: { screen: Screen }) {
  return (
    <MaterialsPane
      making={{ toMake: screen.toMake, onMake: screen.make, planState: screen.planState }}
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
