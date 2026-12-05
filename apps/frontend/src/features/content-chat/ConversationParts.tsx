import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";

export function ConversationLayout({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col gap-3">{children}</div>;
}

export function PointingBar({ children }: { children: ReactNode }) {
  return <p className="flex items-start gap-2 bg-accent px-2 py-1.5 text-xs text-foreground">{children}</p>;
}

export function PointingLabel() {
  return <span className="font-semibold text-primary">Pointing at</span>;
}

export function PointingText({ children }: { children: ReactNode }) {
  return <span className="line-clamp-2 flex-1">{children}</span>;
}

export function StopPointingButton({ onClear }: { onClear: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Stop pointing"
      onClick={onClear}
      className="size-auto p-0 text-xs text-foreground hover:bg-transparent"
    >
      ✕
    </Button>
  );
}

export function ComposerDock({ children }: { children: ReactNode }) {
  return <div className="sticky bottom-0 bg-[var(--chat-surface,var(--card))] pt-2 pb-1">{children}</div>;
}

export function SheetBody({ children }: { children: ReactNode }) {
  return <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>;
}
