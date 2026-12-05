import type { CSSProperties, ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Row, Stack } from "@/shared/components/ui/Layout";

/** The floating toolbar, placed at the selected text. */
export function BubbleToolbar({
  style,
  children,
}: {
  style: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      data-selection-bubble
      role="toolbar"
      aria-label="What to do with the selected text"
      style={style}
      className="z-30"
    >
      {children}
    </div>
  );
}

/** The box where the teacher says what should change. */
export function AskBox({ children }: { children: ReactNode }) {
  return (
    <Stack gap={2} className="w-80 border border-input bg-card p-3">
      {children}
    </Stack>
  );
}

/** The two things that can be done with the selection. */
export function ChoiceBar({ children }: { children: ReactNode }) {
  return (
    <Row gap={4} className="bg-foreground px-3 py-2 text-xs text-card">
      {children}
    </Row>
  );
}

export function ChoiceButton({
  strong = false,
  onClick,
  children,
}: {
  strong?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  const weight = strong ? "font-semibold" : "font-normal";
  return (
    <Button
      variant="link"
      className={`h-auto p-0 text-xs text-card ${weight}`}
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
