import type { ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

export function EvidencePanel({ children }: { children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-foreground">Evidence</h2>
      {children}
    </section>
  );
}

export function EvidenceGroup({
  title,
  aside,
  defaultOpen,
  children,
}: {
  aside?: string;
  children: ReactNode;
  defaultOpen?: boolean;
  title: string;
}) {
  return (
    <Collapsible className="text-xs" defaultOpen={defaultOpen}>
      <CollapsibleTrigger className="cursor-pointer text-left text-sm font-semibold text-foreground">
        {title}
        {aside && (
          <>
            {" "}
            <span className="font-normal text-muted-foreground">{aside}</span>
          </>
        )}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function EvidenceNote({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-muted-foreground">{children}</p>;
}

export function EvidenceHint({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-muted-foreground">{children}</p>;
}

export function CheckList({ children }: { children: ReactNode }) {
  return <ul className="mt-1.5 space-y-1">{children}</ul>;
}

const CHECK_LOOK = {
  passed: { tone: "text-primary", glyph: "✓", word: "Passed" },
  unmet: { tone: "text-destructive", glyph: "✕", word: "Not met" },
} as const;

export function CheckRow({ passed, label, message }: { label: string; message?: string; passed: boolean; }) {
  const look = CHECK_LOOK[passed ? "passed" : "unmet"];
  const unmetMessage = passed ? undefined : message;
  return (
    <li className="flex items-start gap-2">
      <span aria-hidden className={look.tone}>
        {look.glyph}
      </span>
      <span className="sr-only">{look.word}</span>
      <span className="text-muted-foreground">
        {label}
        {unmetMessage && <span className="block text-muted-foreground">{unmetMessage}</span>}
      </span>
    </li>
  );
}

export function RequirementList({ children }: { children: ReactNode }) {
  return <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">{children}</ul>;
}

export function PassageList({ children }: { children: ReactNode }) {
  return <div className="mt-1.5 space-y-1.5">{children}</div>;
}

export function PassageGroup({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <Collapsible className="border-l-2 border-border pl-2">
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground">{label}</CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

export function PassageText({ children }: { children: ReactNode }) {
  return (
    <div className="prose prose-sm relative mt-1 max-h-56 max-w-none overflow-y-auto overscroll-contain text-xs text-muted-foreground">
      {children}
    </div>
  );
}
