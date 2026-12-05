import { ReactNode } from "react";

import { ContentTypeInfo } from "@/features/content/types";
import { Badge } from "@/shared/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/shared/components/ui/collapsible";

import { audienceLine, ContentStatus } from "../status";
import { RowHeader, RowLayout, RowTitle, SpecHeading, SpecList, SpecNote } from "./MaterialRowParts";

function Adaptation({ adaptable }: { adaptable: readonly string[] }) {
  const languages = adaptable.join(", ");
  if (adaptable.length === 0) {
    return <p>Never adapted to a learner.</p>;
  }
  return (
    <p>
      <span className="font-semibold">Adapted to a learner in:</span> {languages}
    </p>
  );
}

function Details({ info }: { info: ContentTypeInfo }) {
  const { spec } = info;
  return (
    <Collapsible className="text-xs text-muted-foreground">
      <CollapsibleTrigger className="cursor-pointer text-left text-primary">Details</CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        <p>{spec.material}</p>
        <SpecNote>For {audienceLine(spec.audience)}</SpecNote>
        <SpecHeading>Structure</SpecHeading>
        <SpecList items={spec.structure} />
        <SpecHeading>Requirements</SpecHeading>
        <SpecList items={spec.requirements} />
        <Adaptation adaptable={spec.adaptable} />
        <SpecNote>Spec revision {spec.revision}</SpecNote>
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * One material of a lesson: its name, where it stands and the one thing to do next, with what
 * it must do kept behind Details. Whatever else the row needs goes below as children.
 */
export function MaterialRow({
  info,
  status,
  action,
  children,
}: {
  action?: ReactNode;
  children?: ReactNode;
  info: ContentTypeInfo;
  status: ContentStatus;
}) {
  return (
    <RowLayout>
      <RowHeader>
        <RowTitle label={info.label}>
          <Badge variant={status.variant}>{status.label}</Badge>
        </RowTitle>
        {action}
      </RowHeader>
      <Details info={info} />
      {children}
    </RowLayout>
  );
}
