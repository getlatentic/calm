import type { ReactNode } from "react";

import { XIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";

export function ComposerLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-1.5">{children}</div>;
}

/** What the next message changes, with a button that stops attaching it. */
export function ChangingChip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <p
      className="flex items-center gap-1 self-start rounded-full bg-accent py-0.5 pr-1 pl-3 text-xs font-medium text-foreground"
      data-testid="changing"
    >
      {label}
      <Button
        aria-label="Stop attaching"
        className="size-5 rounded-full"
        size="icon-xs"
        variant="ghost"
        onClick={onClear}
      >
        <XIcon aria-hidden="true" />
      </Button>
    </p>
  );
}
