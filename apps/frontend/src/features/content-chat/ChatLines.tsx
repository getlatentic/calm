import type { ReactNode, Ref } from "react";

import { ChevronRightIcon } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

const CARD = "rounded-xl border border-border bg-card";

const BUBBLE: Record<"error" | "teacher", string> = {
  teacher: "ml-auto max-w-[85%] rounded-2xl bg-accent text-foreground",
  error: "rounded-2xl bg-destructive/10 text-destructive",
};

export function LineList({ children }: { children: ReactNode }) {
  return (
    <ul aria-live="polite" className="flex-1 space-y-2 overflow-y-auto">
      {children}
    </ul>
  );
}

export function ScrollEnd({ endRef }: { endRef: Ref<HTMLDivElement> }) {
  return <div ref={endRef} />;
}

export function NoteLine({ children }: { children: ReactNode }) {
  return <li className="text-center text-xs text-muted-foreground">{children}</li>;
}

/** What the agent is doing now: one muted, pulsing line in the column of its replies. */
export function StatusLine({ children }: { children: ReactNode }) {
  return (
    <li className="animate-pulse px-1 py-1 text-sm text-muted-foreground" role="status">
      {children}
    </li>
  );
}

export function AgentLine({ children }: { children: ReactNode }) {
  return <li className="px-1 py-1 text-sm text-foreground">{children}</li>;
}

/** The notes sit in a box that scrolls once they run long. */
const NOTES_BOX = "mt-1 max-h-72 overflow-y-auto rounded-lg border border-border bg-muted/40 px-3 py-2";

/** What the agent said along the way: one line to open, the rest kept out of the way. */
export function MinorAgentLine({ children, summary }: { children: ReactNode; summary: string }) {
  return (
    <li className="mr-8 text-xs text-muted-foreground">
      <Collapsible className="group/minor">
        <CollapsibleTrigger className="flex max-w-full items-center gap-1.5 rounded-md py-1 text-left hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">
          <span className="truncate">{summary}</span>
          <ChevronRightIcon className="size-3.5 shrink-0 transition-transform group-data-[open]/minor:rotate-90" />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className={NOTES_BOX}>{children}</div>
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

export function BubbleLine({
  tone,
  queued = false,
  children,
}: {
  children: ReactNode;
  queued?: boolean;
  tone: "error" | "teacher";
}) {
  const className = `px-3.5 py-2 text-sm ${queued ? "opacity-70 " : ""}${BUBBLE[tone]}`;
  return <li className={className}>{children}</li>;
}

export function BubbleText({ children }: { children: ReactNode }) {
  return <span className="whitespace-pre-wrap">{children}</span>;
}

export function QueuedMark() {
  return <span className="ml-2 text-xs text-muted-foreground">queued</span>;
}

export function AttachedList({ children }: { children: ReactNode }) {
  return <p className="mb-1 flex flex-wrap gap-1.5 text-xs text-muted-foreground">{children}</p>;
}

export function AttachedChip({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-background px-2 py-0.5">{children}</span>;
}

export function PointedQuote({ children }: { children: ReactNode }) {
  return <p className="mb-1 border-l-2 border-primary pl-2 text-xs text-muted-foreground">{children}</p>;
}

export function PartialLine({ children }: { children: ReactNode }) {
  return (
    <li data-partial className="px-1 py-1 text-sm text-foreground">
      <BubbleText>{children}</BubbleText>
      <span className="animate-pulse text-muted-foreground"> ▍</span>
    </li>
  );
}

/** The materials a turn saved, one row each, in a box with lines between. */
export function LinkListBox({ children }: { children: ReactNode }) {
  return (
    <li>
      <ul className="divide-y overflow-hidden rounded-xl border border-border bg-card">{children}</ul>
    </li>
  );
}

/** One material: its name, then how much there is of it and a mark that it opens. */
export function LinkButton({ name, detail, onOpen }: { detail: string; name: string; onOpen: () => void }) {
  return (
    <li>
      <button
        className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm text-foreground hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
        data-testid="open-material"
        type="button"
        onClick={onOpen}
      >
        <span className="font-medium">{name}</span>
        <span className="text-muted-foreground">{detail} ›</span>
      </button>
    </li>
  );
}

export function ShowButton({ onShow, children }: { children: ReactNode; onShow: () => void }) {
  return (
    <li>
      <Button className="text-muted-foreground" size="xs" variant="ghost" onClick={onShow}>
        {children}
      </Button>
    </li>
  );
}

export function ViewItem({ children }: { children: ReactNode }) {
  return <li data-chat-view>{children}</li>;
}

export function ViewLabel({ children }: { children: ReactNode }) {
  return <p className="mb-1 text-[11px] tracking-[0.12em] text-muted-foreground uppercase">{children}</p>;
}

export function ViewBox({ padded, children }: { children: ReactNode; padded: boolean }) {
  const className = `overflow-hidden ${CARD} ${padded ? "p-3" : ""}`;
  return <div className={className}>{children}</div>;
}

export function ViewFallback({ children }: { children: ReactNode }) {
  return <p className="p-3 text-xs text-muted-foreground">{children}</p>;
}
