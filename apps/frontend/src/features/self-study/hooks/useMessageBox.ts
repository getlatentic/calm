import type { KeyboardEvent } from "react";

import { useForm, useWatch } from "react-hook-form";

/** The chat's message field: Enter sends, a blank message is dropped, and the field clears once a message is taken. */
export function useMessageBox({ busy, onSend }: { busy?: boolean; onSend: (text: string) => void }) {
  const { register, handleSubmit, reset, control } = useForm<{ text: string }>({ defaultValues: { text: "" } });
  const text = useWatch({ control, name: "text" });
  const send = handleSubmit(({ text: value }) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }
    onSend(trimmed);
    reset({ text: "" });
  });
  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  };

  return { register, send, sendOnEnter, sendDisabled: busy === true || !text.trim() };
}
