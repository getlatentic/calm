import { Button } from "@/shared/components/ui/button";
import { Row } from "@/shared/components/ui/Layout";
import { Textarea } from "@/shared/components/ui/textarea";

import { type SelectionBubbleState, useSelectionBubble } from "../hooks/useSelectionBubble";
import { AskBox, BubbleToolbar, ChoiceBar, ChoiceButton } from "./BubbleParts";

const REQUEST_FIELD = {
  autoFocus: true,
  rows: 2,
  placeholder: "What should change?",
  "aria-label": "What should change?",
} as const;

type Props = {
  /** The teacher's request for what should change about the selected text. */
  onAsk: (request: string) => void;
  onDismiss: () => void;
  /** Present when the plan can be edited by hand. */
  onEdit?: () => void;
  /** Where the selected text is on screen. */
  rect: DOMRect;
};

function RequestBox({ bubble, onDismiss }: { bubble: SelectionBubbleState; onDismiss: () => void }) {
  return (
    <AskBox>
      <Textarea
        {...REQUEST_FIELD}
        value={bubble.request}
        onChange={(event) => bubble.setRequest(event.target.value)}
        onKeyDown={bubble.sendOnEnter}
      />
      <Row gap={2}>
        <Button disabled={bubble.sendDisabled} size="sm" onClick={bubble.send}>
          Send
        </Button>
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Cancel
        </Button>
      </Row>
    </AskBox>
  );
}

/** The request box once the teacher chooses to ask, the two choices before that. */
function BubbleBody({
  bubble,
  onEdit,
  onDismiss,
}: {
  bubble: SelectionBubbleState;
  onDismiss: () => void;
  onEdit?: () => void;
}) {
  if (bubble.asking) {
    return <RequestBox bubble={bubble} onDismiss={onDismiss} />;
  }
  return (
    <ChoiceBar>
      <ChoiceButton strong onClick={bubble.startAsking}>
        Ask the agent about this
      </ChoiceButton>
      {onEdit && <ChoiceButton onClick={onEdit}>Edit this by hand</ChoiceButton>}
    </ChoiceBar>
  );
}

/**
 * What can be done with the words the teacher selected in the plan: ask the agent to change them,
 * right here, or edit by hand.
 */
export function SelectionBubble({ rect, onAsk, onEdit, onDismiss }: Props) {
  const bubble = useSelectionBubble({ rect, onAsk, onDismiss });
  return (
    <BubbleToolbar style={bubble.position}>
      <BubbleBody bubble={bubble} onDismiss={onDismiss} onEdit={onEdit} />
    </BubbleToolbar>
  );
}
