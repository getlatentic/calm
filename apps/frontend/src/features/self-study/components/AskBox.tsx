import { ArrowUpIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

import { useMessageBox } from "../hooks/useMessageBox";
import { AskForm, HiddenLabel, MessageInput, SendRow } from "./AskBoxParts";

const SEND_BUTTON = { type: "submit", size: "icon-sm", variant: "ghost", className: "rounded-full bg-sunken" } as const;

/** The chat's message box. Enter sends; the box clears once the message is taken. */
export function AskBox({
  placeholder,
  busy,
  onSend,
  maxLength = 500,
}: {
  busy?: boolean;
  maxLength?: number;
  onSend: (text: string) => void;
  placeholder: string;
}) {
  // React-hook-form 7 fills a registered input only when register() runs again on render.
  "use no memo";
  const { register, send, sendOnEnter, sendDisabled } = useMessageBox({ busy, onSend });
  return (
    <AskForm
      onSubmit={(event) => {
        void send(event);
      }}
    >
      <HiddenLabel htmlFor="self-study-ask">{placeholder}</HiddenLabel>
      <MessageInput
        id="self-study-ask"
        maxLength={maxLength}
        placeholder={placeholder}
        onKeyDown={sendOnEnter}
        {...register("text")}
      />
      <SendRow>
        <Button {...SEND_BUTTON} aria-label="Send" disabled={sendDisabled}>
          <ArrowUpIcon />
        </Button>
      </SendRow>
    </AskForm>
  );
}
