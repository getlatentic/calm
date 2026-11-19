import { ReactNode, useState } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

type EvaluationDisclosureProps = {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

/** A restrained disclosure surface for secondary evaluation context. */
export function EvaluationDisclosure({
  title,
  summary,
  defaultOpen = false,
  children,
}: EvaluationDisclosureProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Collapsible
      className="overflow-hidden rounded-3xl border border-[color:var(--line)] bg-[color:var(--panel)]"
      onOpenChange={setIsOpen}
      open={isOpen}
      render={<section />}
    >
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3 text-left">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-[color:var(--ink)]">{title}</p>
          {summary ? (
            <p className="text-sm text-[color:var(--muted)]">{summary}</p>
          ) : null}
        </div>
        <span
          className={`text-xs font-semibold text-[color:var(--accent-deep)] transition ${
            isOpen ? "rotate-180" : ""
          }`}
        >
          ▾
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t border-[color:var(--line)] px-4 py-4">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}
