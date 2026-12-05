import { ErrorText } from "@/shared/components/ui/Text";
import { ChatComposer } from "@/shared/components/chat/ChatComposer";

import { useLessonComposer, type Attachments, type Sending } from "../hooks/useLessonComposer";
import { AttachMenu } from "./AttachMenu";
import { ChangingChip, ComposerLayout } from "./ComposerParts";

/** The message box of a lesson chat, with the materials attached to what is being written. */
export function LessonComposer({ attachments, sending }: { attachments: Attachments; sending: Sending }) {
  const { materials, attached, onToggle } = attachments;
  const composer = useLessonComposer(attachments, sending);
  return (
    <ComposerLayout>
      {composer.changing && <ChangingChip label={composer.changing} onClear={composer.clearChanging} />}
      {sending.refused && <ErrorText size="xs">The message was refused. Try again.</ErrorText>}
      <ChatComposer
        {...composer.boxProps}
        testId="lesson-message"
        leading={<AttachMenu materials={materials} attached={attached} onToggle={onToggle} />}
      />
    </ComposerLayout>
  );
}
