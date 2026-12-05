import { Button } from "@/shared/components/ui/button";

import { AskBox } from "./AskBox";

/** Under the chat: a refocus button while one is on offer, and the box for asking about the section. */
export function ReadingChatFooter({
  refocusable,
  onRefocus,
  placeholder,
  busy,
  onSend,
}: {
  refocusable: boolean;
  onRefocus: () => void;
  placeholder: string;
  busy: boolean;
  onSend: (text: string) => void;
}) {
  return (
    <>
      {refocusable && (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-end rounded-full text-accent-deep"
          onClick={onRefocus}
          data-testid="self-caught"
        >
          Help me refocus
        </Button>
      )}
      <AskBox placeholder={placeholder} busy={busy} onSend={onSend} />
    </>
  );
}
