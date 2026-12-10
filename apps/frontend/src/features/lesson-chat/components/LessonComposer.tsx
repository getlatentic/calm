import { ChatComposer } from "@/shared/components/chat/ChatComposer";
import { ErrorText } from "@/shared/components/ui/Text";

import { type Attachments, type Sending, useLessonComposer } from "../hooks/useLessonComposer";
import { ChangingChip, ComposerLayout } from "./ComposerParts";

/** The message box of a lesson chat, naming the material it will change: the one open beside it. */
export function LessonComposer({ attachments, sending }: { attachments: Attachments; sending: Sending }) {
  const composer = useLessonComposer(attachments, sending);
  return (
    <ComposerLayout>
      {composer.changing && <ChangingChip label={composer.changing} onClear={composer.clearChanging} />}
      {sending.refusal && <ErrorText size="xs">{sending.refusal}</ErrorText>}
      <ChatComposer
        {...composer.boxProps}
        testId="lesson-message"
      />
    </ComposerLayout>
  );
}
