import type { ReactNode } from "react";

import { LiveWork } from "@/features/content-chat/LiveWork";
import { Button } from "@/shared/components/ui/button";

import type { ProgressLine } from "@/features/content-chat/useProgressLines";
import { assertNever } from "@/shared/lib/assertNever";

import { createButtonLabel, materialWork, optionsToggleLabel, type MaterialWork } from "../createMaterialView";
import { useCreateMaterial } from "../hooks/useCreateMaterial";
import { NOT_CREATED, ContentStatus } from "../status";
import { ContentTypeInfo } from "@/features/content/types";
import { InstructionsBox, SourcesChoice } from "./MaterialOptions";
import { MaterialRow } from "./MaterialRow";

const CREATING: ContentStatus = { label: "Creating…", variant: "default" };

function StoppedLine({ children }: { children: ReactNode }) {
  return <p className="text-xs text-destructive">{children}</p>;
}

function WorkView({ work, events }: { work: MaterialWork; events: readonly ProgressLine[] }) {
  switch (work.kind) {
    case "live":
      return <LiveWork events={events} stopped={work.stopped} title={work.title} footer={work.footer} />;
    case "failure":
      return <StoppedLine>{work.line}</StoppedLine>;
    case "none":
      return null;
    default:
      return assertNever(work);
  }
}

/**
 * A material not made yet: one button to make it, options behind a link, and the agent at work
 * in the row while it writes. When the agent stops short, its work stays with the reason.
 */
export function CreateMaterial({
  info,
  planVersionId,
  noteApproved,
}: {
  info: ContentTypeInfo;
  planVersionId: string;
  noteApproved: boolean;
}) {
  const make = useCreateMaterial(info, planVersionId);
  const work = materialWork({
    takesInstructions: make.takesInstructions,
    pending: make.pending,
    failure: make.failure,
    progressCount: make.progress.length,
    label: info.label.toLowerCase(),
  });
  const optionsShown = make.optionsOpen && !make.pending;
  const hasOptions = make.choosesSources || make.takesInstructions;
  const showOptionsToggle = !make.pending && hasOptions;
  const showSources = optionsShown && make.choosesSources;
  const showInstructions = optionsShown && make.takesInstructions;
  const status = make.pending ? CREATING : NOT_CREATED;

  return (
    <MaterialRow
      info={info}
      status={status}
      action={
        <Button size="sm" variant="secondary" isLoading={make.pending} onClick={make.create}>
          {createButtonLabel(make.pending, make.stopped)}
        </Button>
      }
    >
      {showOptionsToggle && (
        <Button variant="link" onClick={make.toggleOptions} className="h-auto p-0 text-xs font-normal text-primary">
          {optionsToggleLabel(make.optionsOpen, make.takesInstructions)}
        </Button>
      )}
      {showSources && <SourcesChoice value={make.sources} onChange={make.setSources} noteApproved={noteApproved} />}
      {showInstructions && <InstructionsBox value={make.instructions} onChange={make.setInstructions} />}
      <WorkView work={work} events={make.progress} />
    </MaterialRow>
  );
}
