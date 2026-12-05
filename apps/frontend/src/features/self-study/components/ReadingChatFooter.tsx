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
  busy: boolean;
  onRefocus: () => void;
  onSend: (text: string) => void;
  placeholder: string;
  refocusable: boolean;
}) {
  return (
    <>
      {refocusable && (
        <Button
          className="text-accent-deep justify-self-end rounded-full"
          data-testid="self-caught"
          size="sm"
          variant="outline"
          onClick={onRefocus}
        >
          Help me refocus
        </Button>
      )}
      <AskBox busy={busy} placeholder={placeholder} onSend={onSend} />
    </>
  );
}
