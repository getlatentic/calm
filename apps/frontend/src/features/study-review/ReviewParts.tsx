import type { ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { Subhead } from "./Subhead";

const FOLD_TRIGGER = {
  quiet: "cursor-pointer text-left text-muted-foreground hover:text-foreground",
  strong: "cursor-pointer text-left text-foreground hover:text-primary",
} as const;

export function ReviewLayout({ children }: { children: ReactNode }) {
  return <div className="space-y-10">{children}</div>;
}

export function TwoColumns({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 lg:grid-cols-2">{children}</div>;
}

export function LabelledColumn({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <div className="min-w-0 space-y-2">
      <Subhead>{title}</Subhead>
      {children}
    </div>
  );
}

export function LabelledBlock({ title, children }: { children: ReactNode; title: string; }) {
  return (
    <div className="space-y-2 pt-2">
      <Subhead>{title}</Subhead>
      {children}
    </div>
  );
}

export function Spaced({ children }: { children: ReactNode }) {
  return <div className="pt-2">{children}</div>;
}

export function FoldList({ children }: { children: ReactNode }) {
  return <div className="space-y-2">{children}</div>;
}

export function Fold({
  summary,
  tone = "quiet",
  children,
}: {
  children: ReactNode;
  summary: ReactNode;
  tone?: keyof typeof FOLD_TRIGGER;
}) {
  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className={FOLD_TRIGGER[tone]}>{summary}</CollapsibleTrigger>
      <CollapsibleContent className="mt-3">{children}</CollapsibleContent>
    </Collapsible>
  );
}
