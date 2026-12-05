import type { ReactNode, Ref } from "react";

import { Button } from "@/shared/components/ui/button";
import { CollapsibleTrigger } from "@/shared/components/ui/collapsible";

export function SourceItem({ children }: { children: ReactNode }) {
  return <li className="overflow-hidden rounded-lg border border-border bg-white">{children}</li>;
}

export function SourceToggle({
  recordId,
  label,
  open,
  onToggle,
}: {
  label: string;
  onToggle: () => void;
  open: boolean;
  recordId: string;
}) {
  const actionLabel = open ? "Hide" : "Read source";
  return (
    <Button
      className="h-auto w-full justify-between gap-2 rounded-none px-3 py-1.5 text-left font-normal whitespace-normal hover:bg-transparent"
      variant="ghost"
      onClick={onToggle}
    >
      <span className="text-xs text-primary" title={recordId}>
        {label}
      </span>
      <span className="text-[11px] text-muted-foreground">{actionLabel}</span>
    </Button>
  );
}

export function SourceBody({ boxRef, children }: { boxRef: Ref<HTMLDivElement>; children: ReactNode }) {
  return (
    <div ref={boxRef} className="border-t border-border px-3 py-2 text-xs text-foreground">
      {children}
    </div>
  );
}

export function SourceError({ children }: { children: ReactNode }) {
  return <p className="text-destructive">{children}</p>;
}

export function SourceText({ children }: { children: ReactNode }) {
  return <div className="space-y-1">{children}</div>;
}

export function SourceHeading({ children }: { children: ReactNode }) {
  return <p className="text-[11px] tracking-wide text-muted-foreground uppercase">{children}</p>;
}

export function ChapterList({ children }: { children: ReactNode }) {
  return <div className="space-y-1">{children}</div>;
}

export function ChapterToggle({ label, count }: { count: number; label: string }) {
  const hasSources = count > 0;
  const plural = count > 1 ? "s" : "";
  return (
    <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-2 py-1 text-left text-sm text-foreground">
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{label}</span>
      {hasSources && (
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {count} source{plural}
        </span>
      )}
    </CollapsibleTrigger>
  );
}

export function RecordList({ children }: { children: ReactNode }) {
  return <ul className="space-y-1 pb-2 pl-4">{children}</ul>;
}
