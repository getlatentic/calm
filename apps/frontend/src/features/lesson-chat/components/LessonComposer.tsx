import { XIcon } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";

import { changingLine, type Attached, type Material } from "../lib/attachments";
import { AttachMenu } from "./AttachMenu";

/** The message box of a lesson chat, with the materials attached to what is being written. */
export function LessonComposer({
  materials,
  attached,
  onToggle,
  onClear,
  onSend,
  busy,
  onStop,
  isStopping,
  refused,
}: {
  materials: readonly Material[];
  attached: readonly Attached[];
  onToggle: (item: Attached) => void;
  onClear: () => void;
  onSend: (text: string) => Promise<boolean>;
  busy: boolean;
  onStop: () => void;
  isStopping: boolean;
  refused: boolean;
}) {
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const changing = changingLine(attached, materials);

  const submit = async () => {
    const message = text;
    setText("");
    if (!(await onSend(message))) setText(message);
  };

  return (
    <div className="flex flex-col gap-1.5">
      {changing ? (
        <p
          className="flex items-center gap-1 self-start rounded-full bg-accent py-0.5 pr-1 pl-3 text-xs font-medium text-foreground"
          data-testid="changing"
        >
          {changing}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Stop attaching"
            onClick={() => {
              onClear();
              box.current?.focus();
            }}
            className="size-5 rounded-full"
          >
            <XIcon aria-hidden="true" />
          </Button>
        </p>
      ) : null}
      {refused ? <p className="text-xs text-destructive">The message was refused. Try again.</p> : null}
      <ChatComposer
        boxRef={box}
        value={text}
        onChange={setText}
        onSend={() => void submit()}
        placeholder={changing ? "Say what to change" : "Ask for a material, or a change"}
        working={busy ? { onStop, isStopping } : null}
        hint={busy ? "Will send when the agent is done" : null}
        testId="lesson-message"
        leading={<AttachMenu materials={materials} attached={attached} onToggle={onToggle} />}
      />
    </div>
  );
}
