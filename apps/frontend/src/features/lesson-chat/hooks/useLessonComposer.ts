import { useRef, useState } from "react";

import { type Attached, changingLine, type Material } from "../lib/attachments";
import { composerWords } from "../lib/composerWords";

/** The materials attached to the next message, and how to clear them. */
export type Attachments = {
  attached: readonly Attached[];
  materials: readonly Material[];
  onClear: () => void;
};

/** How a message goes out and what is true of the chat while it works. */
export type Sending = {
  busy: boolean;
  isStopping: boolean;
  onSend: (text: string) => Promise<boolean>;
  onStop: () => void;
  /** Why the last message was not taken; null when it was. */
  refusal: null | string;
  /** Something has been said in this chat. */
  started: boolean;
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
    if (!(await sending.onSend(message))) {
      setText(message);
    }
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
      ...composerWords({ changing, busy, started: sending.started }),
    },
    clearChanging: () => {
      onClear();
      box.current?.focus();
    },
  };
}
