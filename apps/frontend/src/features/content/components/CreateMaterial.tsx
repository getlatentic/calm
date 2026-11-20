import { useId, useState } from "react";

import { LiveWork } from "@/features/content-chat/LiveWork";
import { Button } from "@/shared/components/ui/button";
import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Textarea } from "@/shared/components/ui/textarea";

import { failureLine } from "../failure";
import { useGenerationProgress } from "../hooks/useGenerationProgress";
import { useGenerateContent } from "../hooks/useContent";
import { EXPERT_SOURCES, NOT_CREATED, ContentStatus } from "../status";
import { ContentTypeInfo, ExpertSources } from "@/features/content/types";
import { MaterialRow } from "./MaterialRow";

const CREATING: ContentStatus = { label: "Creating…", variant: "default" };
const REFUSED = "Couldn't create it. Try again.";

/** Which expert content a revision note is grounded in; the teacher's lesson note by default. */
function SourcesChoice({
  value,
  onChange,
  noteApproved,
}: {
  value: ExpertSources;
  onChange: (sources: ExpertSources) => void;
  noteApproved: boolean;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <Label id={labelId} className="text-xs font-normal text-muted-foreground">
        Grounded in
      </Label>
      <OptionSelect
        aria-labelledby={labelId}
        options={EXPERT_SOURCES}
        value={value}
        onValueChange={(next) => onChange(next as ExpertSources)}
        className="w-auto text-xs"
      />
      <span className="text-muted-foreground">
        {value === "textbook"
          ? "The lesson note is not read."
          : noteApproved
            ? "Your approved lesson note is read; a step it does not cover uses the textbook."
            : "Your lesson note is not approved yet, so the textbook is used until it is."}
      </span>
    </div>
  );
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
  const generate = useGenerateContent(planVersionId, info.type);
  const [sources, setSources] = useState<ExpertSources>("lesson-note");
  const [instructions, setInstructions] = useState("");
  const [optionsOpen, setOptionsOpen] = useState(false);
  const choosesSources = info.type === "revision-note";
  const takesInstructions = info.engine === "mcp";
  const failure = generate.failure ?? (generate.isError ? REFUSED : null);
  const progress = useGenerationProgress(
    planVersionId,
    info.type,
    generate.isPending && takesInstructions,
    failure !== null && !generate.isPending && takesInstructions,
  );
  const stopped = !generate.isPending && failure !== null;
  const label = info.label.toLowerCase();

  return (
    <MaterialRow
      info={info}
      status={generate.isPending ? CREATING : NOT_CREATED}
      action={
        <Button
          size="sm"
          variant="secondary"
          isLoading={generate.isPending}
          onClick={() =>
            generate.create({
              sources: choosesSources ? sources : undefined,
              instructions:
                takesInstructions && instructions.trim()
                  ? instructions.trim()
                  : undefined,
            })
          }
        >
          {generate.isPending ? "Creating…" : stopped ? "Try again" : "Create it"}
        </Button>
      }
    >
      {!generate.isPending && (choosesSources || takesInstructions) ? (
        <Button
          variant="link"
          onClick={() => setOptionsOpen((open) => !open)}
          className="h-auto p-0 text-xs font-normal text-primary"
        >
          {optionsOpen
            ? "Hide options"
            : takesInstructions
              ? "Add instructions"
              : "Options"}
        </Button>
      ) : null}
      {optionsOpen && !generate.isPending && choosesSources ? (
        <SourcesChoice
          value={sources}
          onChange={setSources}
          noteApproved={noteApproved}
        />
      ) : null}
      {optionsOpen && !generate.isPending && takesInstructions ? (
        <Label className="block space-y-1 text-xs font-normal text-muted-foreground">
          Tell the agent what you want
          <Textarea
            value={instructions}
            onChange={(event) => setInstructions(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder="For example: three questions, one of them on word problems, with prices in naira."
            className="mt-1 text-foreground"
          />
        </Label>
      ) : null}
      {takesInstructions && (generate.isPending || (stopped && progress.length > 0)) ? (
        <LiveWork
          events={progress}
          stopped={stopped}
          title={
            stopped
              ? `The agent could not finish the ${label}`
              : `The agent is writing the ${label}`
          }
          footer={
            stopped
              ? failureLine(failure ?? REFUSED)
              : "It takes a few minutes. When it is made, keep talking to the same agent from its page."
          }
        />
      ) : stopped ? (
        <p className="text-xs text-destructive">
          {failureLine(failure ?? REFUSED)}
        </p>
      ) : null}
    </MaterialRow>
  );
}
