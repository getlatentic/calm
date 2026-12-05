import type { CSSProperties, ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Row, Stack } from "@/shared/components/ui/Layout";

/** The floating toolbar, placed at the selected text. */
export function BubbleToolbar({
  style,
  children,
}: {
  children: ReactNode;
  style: CSSProperties;
}) {
  return (
    <div
      data-selection-bubble
      aria-label="What to do with the selected text"
      className="z-30"
      role="toolbar"
      style={style}
    >
      {children}
    </div>
  );
}

/** The box where the teacher says what should change. */
export function AskBox({ children }: { children: ReactNode }) {
  return (
    <Stack className="w-80 border border-input bg-card p-3" gap={2}>
      {children}
    </Stack>
  );
}

/** The two things that can be done with the selection. */
export function ChoiceBar({ children }: { children: ReactNode }) {
  return (
    <Row className="bg-foreground px-3 py-2 text-xs text-card" gap={4}>
      {children}
    </Row>
  );
}

export function ChoiceButton({
  strong = false,
  onClick,
  children,
}: {
  children: ReactNode;
  onClick: () => void;
  strong?: boolean;
}) {
  const weight = strong ? "font-semibold" : "font-normal";
  return (
    <Button
      className={`h-auto p-0 text-xs text-card ${weight}`}
      variant="link"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
