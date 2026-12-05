import type { ReactNode } from "react";

import type { ProgressLine } from "@/features/content-chat/useProgressLines";

import { LiveWork } from "@/features/content-chat/LiveWork";
import { ContentTypeInfo } from "@/features/content/types";
import { Button } from "@/shared/components/ui/button";
import { assertNever } from "@/shared/lib/assertNever";

import { createButtonLabel, materialWork, type MaterialWork, optionsToggleLabel } from "../createMaterialView";
import { useCreateMaterial } from "../hooks/useCreateMaterial";
import { ContentStatus, NOT_CREATED } from "../status";
import { InstructionsBox, SourcesChoice } from "./MaterialOptions";
import { MaterialRow } from "./MaterialRow";

const CREATING: ContentStatus = { label: "Creating…", variant: "default" };

function StoppedLine({ children }: { children: ReactNode }) {
  return <p className="text-xs text-destructive">{children}</p>;
}

function WorkView({ work, events }: { events: readonly ProgressLine[]; work: MaterialWork; }) {
  switch (work.kind) {
    case "failure":
      return <StoppedLine>{work.line}</StoppedLine>;
    case "live":
      return <LiveWork events={events} footer={work.footer} stopped={work.stopped} title={work.title} />;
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
  noteApproved: boolean;
  planVersionId: string;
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
      action={
        <Button isLoading={make.pending} size="sm" variant="secondary" onClick={make.create}>
          {createButtonLabel(make.pending, make.stopped)}
        </Button>
      }
      info={info}
      status={status}
    >
      {showOptionsToggle && (
        <Button className="h-auto p-0 text-xs font-normal text-primary" variant="link" onClick={make.toggleOptions}>
          {optionsToggleLabel(make.optionsOpen, make.takesInstructions)}
        </Button>
      )}
      {showSources && <SourcesChoice noteApproved={noteApproved} value={make.sources} onChange={make.setSources} />}
      {showInstructions && <InstructionsBox value={make.instructions} onChange={make.setInstructions} />}
      <WorkView events={make.progress} work={work} />
    </MaterialRow>
  );
}
