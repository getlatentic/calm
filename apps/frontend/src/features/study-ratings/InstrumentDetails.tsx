import type { ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { numbered, scaleGuideView, scaleSummary } from "./instrumentView";
import { InstrumentCriterion, StudyInstrument } from "./types";
import { assertNever } from "@/shared/lib/assertNever";

function ScaleSummary({
  instrument,
  comparative,
}: {
  instrument: StudyInstrument;
  comparative: boolean;
}) {
  return (
    <p className="text-xs text-muted-foreground">
      {scaleSummary(instrument, comparative)}
    </p>
  );
}

function SmallNote({ children }: { children: ReactNode }) {
  return <p className="text-xs text-muted-foreground">{children}</p>;
}

function ScaleGuide({ criterion, comparative }: { criterion: InstrumentCriterion; comparative: boolean }) {
  const guide = scaleGuideView(criterion, comparative);
  switch (guide.kind) {
    case "descriptors":
      return (
        <ol className="list-decimal pl-5 text-xs">
          {guide.descriptors.map((descriptor) => (
            <li key={descriptor}>{descriptor}</li>
          ))}
        </ol>
      );
    case "better":
      return <p className="text-xs">Better means: {guide.better}</p>;
    case "none":
      return null;
    default:
      return assertNever(guide);
  }
}

function CriterionBlock({
  criterion,
  ordinal,
  comparative,
}: {
  criterion: InstrumentCriterion;
  ordinal: number;
  comparative: boolean;
}) {
  return (
    <div className="space-y-1">
      <p className="font-medium text-foreground">
        {ordinal}. {criterion.name}
      </p>
      <p>{criterion.question}</p>
      <ScaleGuide criterion={criterion} comparative={comparative} />
      {criterion.notes.map((note) => (
        <SmallNote key={note}>{note}</SmallNote>
      ))}
    </div>
  );
}

/** The criteria as the raters read them: each question, and what every point on its scale means. */
export function InstrumentDetails({
  criteria,
  instrument,
  comparative,
}: {
  criteria: InstrumentCriterion[];
  instrument: StudyInstrument;
  comparative: boolean;
}) {
  return (
    <Collapsible className="text-sm text-muted-foreground">
      <CollapsibleTrigger className="cursor-pointer text-left text-muted-foreground hover:text-foreground">
        The criteria as the raters read them
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-3">
        <ScaleSummary instrument={instrument} comparative={comparative} />
        {numbered(criteria).map(({ item, ordinal }) => (
          <CriterionBlock
            key={item.id}
            criterion={item}
            ordinal={ordinal}
            comparative={comparative}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}
