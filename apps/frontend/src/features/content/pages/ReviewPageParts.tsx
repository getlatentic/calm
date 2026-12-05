import type { ReactNode } from "react";

import { Button } from "@/shared/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

export function ReviewLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>;
}

export function ReviewHeader({ children }: { children: ReactNode }) {
  return <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">{children}</header>;
}

export function ReviewHeading({ children }: { children: ReactNode }) {
  return <div className="min-w-0 space-y-1">{children}</div>;
}

export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <Button className="h-auto p-0 font-normal text-primary" variant="link" onClick={onBack}>
      ← Back
    </Button>
  );
}

export function ReviewTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-semibold text-foreground">{children}</h1>;
}

export function HeaderActions({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-2">{children}</div>;
}

export function ContentArea({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-col md:h-[70dvh]">{children}</div>;
}

export function ComparePanes({ children }: { children: ReactNode }) {
  return <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-2">{children}</div>;
}

export function ContentColumn({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 min-w-0 flex-col">{children}</div>;
}

export function PlanBox({ children }: { children: ReactNode }) {
  return (
    <div className="relative max-h-[70dvh] overflow-y-auto overscroll-contain border border-border bg-white p-4 md:max-h-none md:min-h-0">
      {children}
    </div>
  );
}

export function PageNotice({ children }: { children: ReactNode }) {
  return <p className="px-8 py-6 text-sm text-muted-foreground">{children}</p>;
}

export function AgentNotice({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground/70">{children}</p>;
}

export function Provenance({ children }: { children: ReactNode }) {
  return (
    <Collapsible className="text-xs text-muted-foreground">
      <CollapsibleTrigger className="cursor-pointer text-left font-semibold hover:text-foreground">
        How it was made
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2" render={<p />}>
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
