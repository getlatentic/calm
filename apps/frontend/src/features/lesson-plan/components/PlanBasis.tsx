import type { ReactNode } from "react";

import { SourceReferences } from "@/shared/components/references/SourceReferences";
import { Chevron } from "@/shared/components/ui/Chevron";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";
import { Overline } from "@/shared/components/ui/Overline";

import type { SessionPlanData } from "./SessionPlanView";

import { planBasisOf } from "../lib/planBasis";

function BasisRow({ label, children }: { children: ReactNode; label: string; }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

/** What the lesson draws on: what students know, the materials and the sources; closed to one line. */
export function PlanBasis({
  sessionPlan,
}: {
  sessionPlan: Pick<SessionPlanData, "entry_behaviour" | "instructional_materials" | "references">;
}) {
  const basis = planBasisOf(sessionPlan);
  if (basis.isEmpty) return null;
  const entryText = basis.entry.join(", ");
  const materialsText = basis.materials.join(", ");
  return (
    <Collapsible
      aria-label="Basis for the plan"
      className="group border border-border bg-card"
    >
      <CollapsibleTrigger className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
        <Overline level="span">Basis for the plan</Overline>
        <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
          {basis.summary}
        </span>
        <Chevron className="transition-transform group-data-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent
        className="flex flex-col gap-2 border-t border-border px-4 py-3"
        render={<dl />}
      >
        {basis.hasEntry && (
          <BasisRow label="Students already know">{entryText}</BasisRow>
        )}
        {basis.hasMaterials && (
          <BasisRow label="Materials">{materialsText}</BasisRow>
        )}
        {basis.hasReferences && (
          <BasisRow label="Sources">
            <SourceReferences references={basis.references} />
          </BasisRow>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
