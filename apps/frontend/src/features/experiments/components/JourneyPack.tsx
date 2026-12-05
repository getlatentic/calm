import type { ComparePackManifest } from "@calm/react";
import type { ReactNode } from "react";

import { ContentBlockRenderer } from "@calm/react";

import { Badge } from "@/shared/components/ui/badge";

import { Note } from "./ExperimentText";

type Step = ComparePackManifest["steps"][number];

function StepList({ children }: { children: ReactNode }) {
  return <div className="space-y-6">{children}</div>;
}

function StepHeading({ step }: { step: Step }) {
  const title = step.title ?? "Section";
  return (
    <div className="flex items-center justify-between gap-2">
      <h4 className="font-semibold text-foreground">{title}</h4>
      {step.personalisation_band && <Badge variant="default">{step.personalisation_band}</Badge>}
    </div>
  );
}

const blockKey = (step: Step, block: Step["blocks"][number], index: number) =>
  block.id ?? `${step.step_id}-${index}`;

function StepBlocks({ step }: { step: Step }) {
  return (
    <div className="mt-2 space-y-2">
      {step.blocks.map((block, index) => (
        <ContentBlockRenderer key={blockKey(step, block, index)} block={block} />
      ))}
    </div>
  );
}

/** Renders a study pack as real learner-facing sections + blocks (journey step). */
export function JourneyPack({ manifest }: { manifest: ComparePackManifest | null }) {
  if (!manifest) {
    return <Note italic>No pack generated for this step.</Note>;
  }
  return (
    <StepList>
      {manifest.steps.map((step) => (
        <article key={step.step_id}>
          <StepHeading step={step} />
          <StepBlocks step={step} />
        </article>
      ))}
    </StepList>
  );
}
