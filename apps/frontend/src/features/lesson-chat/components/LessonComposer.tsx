import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { ErrorText } from "@/shared/components/ui/Text";

import { type Attachments, type Sending, useLessonComposer } from "../hooks/useLessonComposer";
import { AttachMenu } from "./AttachMenu";
import { ChangingChip, ComposerLayout } from "./ComposerParts";

/** The message box of a lesson chat, with the materials attached to what is being written. */
export function LessonComposer({ attachments, sending }: { attachments: Attachments; sending: Sending }) {
  const { materials, attached, onToggle } = attachments;
  const composer = useLessonComposer(attachments, sending);
  return (
    <ComposerLayout>
      {composer.changing && <ChangingChip label={composer.changing} onClear={composer.clearChanging} />}
      {sending.refusal && <ErrorText size="xs">{sending.refusal}</ErrorText>}
      <ChatComposer
        {...composer.boxProps}
        leading={<AttachMenu attached={attached} materials={materials} onToggle={onToggle} />}
        testId="lesson-message"
      />
    </ComposerLayout>
  );
}
