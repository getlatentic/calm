import type { ReactNode } from "react";

import { Row } from "@/shared/components/ui/Layout";
import { TextButton } from "@/shared/components/ui/TextButton";

/** The outlined box one objective's fields sit in. */
export function ObjectiveBox({ children }: { children: ReactNode }) {
  return <div className="space-y-4 border border-input bg-card p-4">{children}</div>;
}

/** An objective's number, and the button that removes it. */
export function ObjectiveHeading({
  number,
  onRemove,
}: {
  number: number;
  onRemove: () => void;
}) {
  return (
    <Row between className="border-b border-border pb-2">
      <p className="text-sm font-semibold text-foreground">Objective {number}</p>
      <TextButton compact tone="remove" onClick={onRemove}>
        Remove
      </TextButton>
    </Row>
  );
}
