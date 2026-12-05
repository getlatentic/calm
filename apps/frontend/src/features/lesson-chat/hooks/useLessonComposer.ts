import { useRef, useState } from "react";

import { composerWords } from "../lib/composerWords";
import { changingLine, type Attached, type Material } from "../lib/attachments";

/** The materials the next message can attach, which are attached, and how to change that. */
export type Attachments = {
  materials: readonly Material[];
  attached: readonly Attached[];
  onToggle: (item: Attached) => void;
  onClear: () => void;
};

/** How a message goes out and what is true of the chat while it works. */
export type Sending = {
  onSend: (text: string) => Promise<boolean>;
  busy: boolean;
  onStop: () => void;
  isStopping: boolean;
  refused: boolean;
};

/** The message being typed, what it changes, and sending it; a message that is refused comes back to the box. */
export function useLessonComposer({ materials, attached, onClear }: Attachments, sending: Sending) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const changing = changingLine(attached, materials);
  const { busy, onStop, isStopping } = sending;
  const submit = async () => {
    const message = text;
    setText("");
    if (!(await sending.onSend(message))) setText(message);
  };
  return {
    changing,
    boxProps: {
      boxRef: box,
      value: text,
      onChange: setText,
      onSend: () => {
        void submit();
      },
      working: busy ? { onStop, isStopping } : null,
      ...composerWords(changing, busy),
    },
    clearChanging: () => {
      onClear();
      box.current?.focus();
    },
  };
}
