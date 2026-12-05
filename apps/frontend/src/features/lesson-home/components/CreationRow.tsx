import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { RuledItem } from "@/shared/components/ui/RuledList";

import type { Creation } from "../hooks/useCreationsInProgress";

function StatusDot({ stopped }: { stopped: boolean }) {
  const tone = stopped ? "bg-destructive" : "animate-pulse bg-primary";
  return <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${tone}`} />;
}

/** One material the agent is writing: its name and how it stands, and its work when open. */
export function CreationRow({
  creation,
  isOpen,
  onToggle,
  children,
}: {
  /** The agent's work, shown while the row is open. */
  children: ReactNode;
  creation: Creation;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const statusText = creation.stopped ? "Stopped" : "Writing";
  return (
    <RuledItem>
      <Button
        aria-expanded={isOpen}
        className="h-auto w-full justify-start gap-3 rounded-none px-3 py-2.5 text-left font-normal whitespace-normal"
        variant="ghost"
        onClick={onToggle}
      >
        <StatusDot stopped={creation.stopped} />
        <span className="flex-1 font-semibold text-foreground">{creation.info.label}</span>
        <span className="text-xs text-muted-foreground">{statusText}</span>
      </Button>
      {isOpen && <div className="px-3 pb-3">{children}</div>}
    </RuledItem>
  );
}
