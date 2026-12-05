import { type ReactNode, useId } from "react";

import { Label } from "@/shared/components/ui/label";
import { OptionSelect } from "@/shared/components/ui/option-select";
import { Textarea } from "@/shared/components/ui/textarea";

import type { ExpertSources } from "../types";

import { sourcesHint } from "../createMaterialView";
import { EXPERT_SOURCES } from "../status";

function SourcesRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{children}</div>;
}

function SourcesHint({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

/** Which expert content a revision note is grounded in; the teacher's lesson note by default. */
export function SourcesChoice({
  value,
  onChange,
  noteApproved,
}: {
  noteApproved: boolean;
  onChange: (sources: ExpertSources) => void;
  value: ExpertSources;
}) {
  const labelId = useId();
  return (
    <SourcesRow>
      <Label className="text-xs font-normal text-muted-foreground" id={labelId}>
        Grounded in
      </Label>
      <OptionSelect
        aria-labelledby={labelId}
        className="w-auto text-xs"
        options={EXPERT_SOURCES}
        value={value}
        onValueChange={(next) => onChange(next as ExpertSources)}
      />
      <SourcesHint>{sourcesHint(value, noteApproved)}</SourcesHint>
    </SourcesRow>
  );
}

const INSTRUCTIONS_FIELD = {
  rows: 3,
  maxLength: 4000,
  placeholder: "For example: three questions, one of them on word problems, with prices in naira.",
};

/** A box for what the teacher wants from the agent, in her own words. */
export function InstructionsBox({ value, onChange }: { onChange: (text: string) => void; value: string; }) {
  return (
    <Label className="block space-y-1 text-xs font-normal text-muted-foreground">
      Tell the agent what you want
      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...INSTRUCTIONS_FIELD}
        className="mt-1 text-foreground"
      />
    </Label>
  );
}
